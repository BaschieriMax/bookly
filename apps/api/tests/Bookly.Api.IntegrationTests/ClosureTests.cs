using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Bookly.Api.Entities;
using Bookly.Api.IntegrationTests.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace Bookly.Api.IntegrationTests;

/// <summary>DEC-054: closures of the whole business for holidays and public holidays.</summary>
[Collection(DatabaseCollection.Name)]
public sealed class ClosureTests(PostgresFixture database) : IDisposable
{
    private readonly BooklyApiFactory _factory = new(database);

    // The factory's clock: Monday 1 March 2027, 08:00 in Rome. Tuesday 2 and Wednesday 3 are open.
    private const string Tuesday = "2027-03-02";
    private const string Wednesday = "2027-03-03";

    private sealed record Shop(Tenant Tenant, StaffMember Staff, Service Service, AppUser Owner, Appointment Booked);

    /// <summary>One barber working Tuesday and Wednesday 09:00–13:00, booked Tuesday 10:00 (Rome).</summary>
    private async Task<Shop> ArrangeShopAsync()
    {
        await using var db = database.CreateDbContext();
        var tenant = await TestData.AddTenantAsync(db);
        var staff = await TestData.AddStaffAsync(db, tenant.Id, "Luca");
        var service = await TestData.AddServiceAsync(db, tenant.Id, "Taglio", duration: 30, buffer: 0);
        await TestData.EnableServiceAsync(db, tenant.Id, staff.Id, service.Id);
        foreach (var day in new[] { DayOfWeek.Tuesday, DayOfWeek.Wednesday })
        {
            await TestData.AddWorkingHoursAsync(db, tenant.Id, staff.Id, day, new TimeOnly(9, 0), new TimeOnly(13, 0));
        }

        var customer = await TestData.AddCustomerAsync(db);
        var booked = TestData.NewAppointment(tenant.Id, staff.Id, service, customer.Id, new DateTimeOffset(2027, 3, 2, 9, 0, 0, TimeSpan.Zero));
        db.Appointments.Add(booked);
        await db.SaveChangesAsync();

        var owner = await TestUsers.CreateAsync(_factory, memberships: (tenant.Id, TenantRole.Owner));
        return new Shop(tenant, staff, service, owner, booked);
    }

    private static async Task<JsonElement> JsonAsync(HttpResponseMessage response) =>
        await response.Content.ReadFromJsonAsync<JsonElement>();

    private static async Task<string?> CodeAsync(HttpResponseMessage response) =>
        (await JsonAsync(response)).GetProperty("code").GetString();

    private static Task<HttpResponseMessage> AddClosureAsync(
        ApiSession session, string startDate, string endDate, string kind = "Vacation", string? label = null) =>
        session.PostAsync("/api/admin/closures", new { startDate, endDate, kind, label });

    private async Task<int> SlotCountAsync(HttpClient client, Shop shop, string date)
    {
        var body = await client.GetFromJsonAsync<JsonElement>(
            $"/api/public/tenants/{shop.Tenant.Slug}/availability?serviceId={shop.Service.Id}&date={date}");
        return body.GetProperty("slots").GetArrayLength();
    }

    [Fact]
    public async Task A_closure_removes_online_slots_and_reports_the_appointments_already_booked()
    {
        var shop = await ArrangeShopAsync();
        using var session = await TestUsers.LoginAsync(_factory, shop.Owner);
        using var client = _factory.CreateClient();
        Assert.True(await SlotCountAsync(client, shop, Tuesday) > 0);

        using var created = await AddClosureAsync(session, Tuesday, Tuesday, "Holiday", "  Festa del patrono ");

        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var body = await JsonAsync(created);
        Assert.Equal(1, body.GetProperty("conflictingAppointments").GetInt32());
        var closure = body.GetProperty("closure");
        Assert.Equal("Holiday", closure.GetProperty("kind").GetString());
        Assert.Equal("Festa del patrono", closure.GetProperty("label").GetString());

        // The booked appointment is kept: the owner decides what to do with it.
        await using (var db = database.CreateDbContext())
        {
            Assert.Equal(AppointmentStatus.Confirmed, (await db.Appointments.IgnoreQueryFilters().SingleAsync(a => a.Id == shop.Booked.Id)).Status);
        }

        Assert.Equal(0, await SlotCountAsync(client, shop, Tuesday));
        Assert.True(await SlotCountAsync(client, shop, Wednesday) > 0);
        var days = await client.GetFromJsonAsync<JsonElement>(
            $"/api/public/tenants/{shop.Tenant.Slug}/availability/days?serviceId={shop.Service.Id}&from={Tuesday}&to={Wednesday}");
        Assert.Equal([false, true], days.GetProperty("days").EnumerateArray().Select(d => d.GetProperty("available").GetBoolean()));

        // Booking the closed day anyway is refused like any other slot that is not offered.
        var customer = await TestUsers.CreateAsync(_factory);
        using var customerSession = await TestUsers.LoginAsync(_factory, customer);
        using var booking = await customerSession.PostAsync(
            $"/api/tenants/{shop.Tenant.Slug}/appointments",
            new { serviceId = shop.Service.Id, start = "2027-03-02T12:00:00+01:00" });
        Assert.Equal(HttpStatusCode.Conflict, booking.StatusCode);
        Assert.Equal("booking.slot_unavailable", await CodeAsync(booking));

        var list = await session.Client.GetFromJsonAsync<JsonElement>("/api/admin/closures");
        var id = Assert.Single(list.EnumerateArray()).GetProperty("id").GetGuid();
        using var deleted = await session.SendAsync(HttpMethod.Delete, $"/api/admin/closures/{id}");
        Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        Assert.True(await SlotCountAsync(client, shop, Tuesday) > 0);
    }

    [Fact]
    public async Task Closures_must_be_valid_and_must_not_overlap()
    {
        var shop = await ArrangeShopAsync();
        using var session = await TestUsers.LoginAsync(_factory, shop.Owner);

        using var first = await AddClosureAsync(session, "2027-08-09", "2027-08-22");
        using var overlapping = await AddClosureAsync(session, "2027-08-22", "2027-08-23");
        using var adjacent = await AddClosureAsync(session, "2027-08-23", "2027-08-23", "Other");
        using var reversed = await AddClosureAsync(session, "2027-08-30", "2027-08-29");
        using var tooLong = await AddClosureAsync(session, "2027-09-01", "2028-09-01");
        using var past = await AddClosureAsync(session, "2027-02-20", "2027-02-28");
        using var badKind = await AddClosureAsync(session, "2027-10-01", "2027-10-01", "Sunday");

        Assert.Equal(HttpStatusCode.Created, first.StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, overlapping.StatusCode);
        Assert.Equal("admin.overlapping_closure", await CodeAsync(overlapping));
        Assert.Equal(HttpStatusCode.Created, adjacent.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, reversed.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, tooLong.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, past.StatusCode);
        Assert.Equal("admin.in_past", await CodeAsync(past));
        Assert.Equal(HttpStatusCode.BadRequest, badKind.StatusCode);
    }

    [Fact]
    public async Task Only_the_owner_manages_closures_of_their_own_business()
    {
        var shop = await ArrangeShopAsync();
        var other = await ArrangeShopAsync();
        var staffUser = await TestUsers.CreateAsync(_factory, memberships: (shop.Tenant.Id, TenantRole.Staff));

        using var owner = await TestUsers.LoginAsync(_factory, shop.Owner);
        using var created = await AddClosureAsync(owner, Tuesday, Tuesday);
        var id = (await JsonAsync(created)).GetProperty("closure").GetProperty("id").GetGuid();

        using var staff = await TestUsers.LoginAsync(_factory, staffUser);
        using var staffList = await staff.Client.GetAsync("/api/admin/closures");
        using var staffAdd = await AddClosureAsync(staff, Wednesday, Wednesday);
        Assert.Equal(HttpStatusCode.Forbidden, staffList.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, staffAdd.StatusCode);

        using var otherOwner = await TestUsers.LoginAsync(_factory, other.Owner);
        using var otherDelete = await otherOwner.SendAsync(HttpMethod.Delete, $"/api/admin/closures/{id}");
        var otherList = await otherOwner.Client.GetFromJsonAsync<JsonElement>("/api/admin/closures");
        Assert.Equal(HttpStatusCode.NotFound, otherDelete.StatusCode);
        Assert.Equal(0, otherList.GetArrayLength());

        // The other business stays open on Tuesday.
        using var client = _factory.CreateClient();
        Assert.True(await SlotCountAsync(client, other, Tuesday) > 0);
    }

    [Fact]
    public async Task The_public_page_gets_today_and_the_upcoming_closures_with_adjacent_ones_joined()
    {
        var shop = await ArrangeShopAsync();
        using var session = await TestUsers.LoginAsync(_factory, shop.Owner);
        await AddClosureAsync(session, "2027-03-01", "2027-03-02", "Vacation", "Ferie invernali");
        await AddClosureAsync(session, "2027-03-03", "2027-03-03", "Holiday");
        await AddClosureAsync(session, "2027-03-20", "2027-03-21", "Other");
        await AddClosureAsync(session, "2027-12-24", "2027-12-26", "Holiday", "Natale"); // beyond the 60-day horizon

        using var client = _factory.CreateClient();
        var body = await client.GetFromJsonAsync<JsonElement>($"/api/public/tenants/{shop.Tenant.Slug}/closures");

        Assert.Equal("2027-03-01", body.GetProperty("today").GetString());
        var closures = body.GetProperty("closures").EnumerateArray().ToList();
        Assert.Equal(2, closures.Count);
        Assert.Equal("2027-03-01", closures[0].GetProperty("startDate").GetString());
        Assert.Equal("2027-03-03", closures[0].GetProperty("endDate").GetString());
        Assert.Equal("Vacation", closures[0].GetProperty("kind").GetString());
        Assert.Equal("Ferie invernali", closures[0].GetProperty("label").GetString());
        Assert.Equal("2027-03-20", closures[1].GetProperty("startDate").GetString());
        Assert.Equal("Other", closures[1].GetProperty("kind").GetString());

        using var unknown = await client.GetAsync("/api/public/tenants/non-esiste/closures");
        Assert.Equal(HttpStatusCode.NotFound, unknown.StatusCode);
    }

    [Fact]
    public async Task The_calendar_shows_closures_and_entering_or_moving_on_a_closed_day_needs_care()
    {
        var shop = await ArrangeShopAsync();
        using var session = await TestUsers.LoginAsync(_factory, shop.Owner);
        await AddClosureAsync(session, Wednesday, Wednesday, "Holiday", "Patrono");

        var calendar = await session.Client.GetFromJsonAsync<JsonElement>($"/api/admin/calendar?from={Tuesday}&to={Wednesday}");
        var closure = Assert.Single(calendar.GetProperty("closures").EnumerateArray());
        Assert.Equal(Wednesday, closure.GetProperty("startDate").GetString());
        Assert.Equal("Patrono", closure.GetProperty("label").GetString());

        object Body(bool allowOutsideHours) => new
        {
            serviceId = shop.Service.Id,
            staffId = shop.Staff.Id,
            date = Wednesday,
            time = "10:00",
            newCustomer = new { firstName = "Giulia", lastName = "Bianchi", phone = "347 222 3344", email = (string?)null },
            notifyCustomer = false,
            allowOutsideHours,
        };

        using var refused = await session.PostAsync("/api/admin/appointments", Body(false));
        Assert.Equal(HttpStatusCode.UnprocessableEntity, refused.StatusCode);
        Assert.Equal("admin.business_closed", await CodeAsync(refused));

        using var confirmed = await session.PostAsync("/api/admin/appointments", Body(true));
        Assert.Equal(HttpStatusCode.Created, confirmed.StatusCode);

        using var moved = await session.PostAsync($"/api/admin/appointments/{shop.Booked.Id}/move", new { date = Wednesday, time = "11:00" });
        Assert.Equal(HttpStatusCode.UnprocessableEntity, moved.StatusCode);
        Assert.Equal("admin.business_closed", await CodeAsync(moved));
    }

    public void Dispose() => _factory.Dispose();
}
