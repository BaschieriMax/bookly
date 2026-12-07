using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Bookly.Api.Entities;
using Bookly.Api.IntegrationTests.Infrastructure;

namespace Bookly.Api.IntegrationTests;

/// <summary>DEC-056: free, full and closed days in the date pickers.</summary>
[Collection(DatabaseCollection.Name)]
public sealed class DayStatusTests(PostgresFixture database) : IDisposable
{
    private readonly BooklyApiFactory _factory = new(database);

    // The factory's clock: Monday 1 March 2027, 08:00 in Rome (UTC+1).
    private sealed record Shop(Tenant Tenant, StaffMember Staff, Service Service, AppUser Owner, Appointment FirstOfWednesday);

    /// <summary>
    /// Luca, 30-minute haircut, no buffer. Sunday 28 Feb (past) and Tue–Fri he works: Tuesday
    /// 09:00–13:00 with one booking; Wednesday only 09:00–10:00 and booked twice (full);
    /// Thursday on time off all day; Friday the business is closed for "Patrono".
    /// </summary>
    private async Task<Shop> ArrangeShopAsync()
    {
        await using var db = database.CreateDbContext();
        var tenant = await TestData.AddTenantAsync(db);
        var staff = await TestData.AddStaffAsync(db, tenant.Id, "Luca");
        var service = await TestData.AddServiceAsync(db, tenant.Id, "Taglio", duration: 30, buffer: 0);
        await TestData.EnableServiceAsync(db, tenant.Id, staff.Id, service.Id);
        foreach (var day in new[] { DayOfWeek.Sunday, DayOfWeek.Tuesday, DayOfWeek.Thursday, DayOfWeek.Friday })
        {
            await TestData.AddWorkingHoursAsync(db, tenant.Id, staff.Id, day, new TimeOnly(9, 0), new TimeOnly(13, 0));
        }

        await TestData.AddWorkingHoursAsync(db, tenant.Id, staff.Id, DayOfWeek.Wednesday, new TimeOnly(9, 0), new TimeOnly(10, 0));

        var customer = await TestData.AddCustomerAsync(db);
        db.Appointments.Add(TestData.NewAppointment(tenant.Id, staff.Id, service, customer.Id, new DateTimeOffset(2027, 3, 2, 9, 0, 0, TimeSpan.Zero)));
        var first = TestData.NewAppointment(tenant.Id, staff.Id, service, customer.Id, new DateTimeOffset(2027, 3, 3, 8, 0, 0, TimeSpan.Zero));
        db.Appointments.Add(first);
        db.Appointments.Add(TestData.NewAppointment(tenant.Id, staff.Id, service, customer.Id, new DateTimeOffset(2027, 3, 3, 8, 30, 0, TimeSpan.Zero)));
        db.TimeOffs.Add(new TimeOff
        {
            Id = Guid.NewGuid(),
            TenantId = tenant.Id,
            StaffMemberId = staff.Id,
            StartUtc = new DateTimeOffset(2027, 3, 3, 23, 0, 0, TimeSpan.Zero), // Thursday 00:00 Rome
            EndUtc = new DateTimeOffset(2027, 3, 4, 23, 0, 0, TimeSpan.Zero),
        });
        db.TenantClosures.Add(new TenantClosure
        {
            Id = Guid.NewGuid(),
            TenantId = tenant.Id,
            StartDate = new DateOnly(2027, 3, 5),
            EndDate = new DateOnly(2027, 3, 5),
            Kind = ClosureKind.Holiday,
            Label = "Patrono",
            CreatedAt = DateTimeOffset.UtcNow,
        });
        await db.SaveChangesAsync();

        var owner = await TestUsers.CreateAsync(_factory, memberships: (tenant.Id, TenantRole.Owner));
        return new Shop(tenant, staff, service, owner, first);
    }

    private static async Task<string[]> StatusesAsync(HttpClient client, string url)
    {
        var body = await client.GetFromJsonAsync<JsonElement>(url);
        return [.. body.GetProperty("days").EnumerateArray().Select(d => d.GetProperty("status").GetString()!)];
    }

    [Fact]
    public async Task The_business_sees_free_full_closed_off_absent_and_past_days()
    {
        var shop = await ArrangeShopAsync();
        using var session = await TestUsers.LoginAsync(_factory, shop.Owner);

        var body = await session.Client.GetFromJsonAsync<JsonElement>("/api/admin/availability/days?from=2027-02-28&to=2027-03-06");

        Assert.Equal("2027-03-01", body.GetProperty("today").GetString());
        var days = body.GetProperty("days").EnumerateArray().ToList();
        Assert.Equal(
            ["Past", "Off", "Free", "Full", "Absent", "Closed", "Off"],
            days.Select(d => d.GetProperty("status").GetString()));
        Assert.Equal("Holiday", days[5].GetProperty("closureKind").GetString());
        Assert.Equal("Patrono", days[5].GetProperty("closureLabel").GetString());
        Assert.Equal(JsonValueKind.Null, days[2].GetProperty("closureLabel").ValueKind);
    }

    [Fact]
    public async Task Moving_an_appointment_does_not_count_it_and_keeps_its_length()
    {
        var shop = await ArrangeShopAsync();
        using var session = await TestUsers.LoginAsync(_factory, shop.Owner);
        var range = $"from=2027-03-03&to=2027-03-03&staffId={shop.Staff.Id}";

        Assert.Equal(["Full"], await StatusesAsync(session.Client, $"/api/admin/availability/days?{range}&serviceId={shop.Service.Id}"));
        Assert.Equal(["Free"], await StatusesAsync(session.Client, $"/api/admin/availability/days?{range}&ignoreAppointmentId={shop.FirstOfWednesday.Id}"));
    }

    [Fact]
    public async Task Customers_see_full_and_closed_days_but_not_why_nobody_works()
    {
        var shop = await ArrangeShopAsync();
        using var client = _factory.CreateClient();

        var statuses = await StatusesAsync(
            client, $"/api/public/tenants/{shop.Tenant.Slug}/availability/days?serviceId={shop.Service.Id}&from=2027-03-01&to=2027-03-06");

        Assert.Equal(["Closed", "Free", "Full", "Closed", "Closed", "Closed"], statuses);
    }

    [Fact]
    public async Task Bad_ranges_and_unknown_services_are_refused()
    {
        var shop = await ArrangeShopAsync();
        using var session = await TestUsers.LoginAsync(_factory, shop.Owner);

        using var reversed = await session.Client.GetAsync("/api/admin/availability/days?from=2027-03-05&to=2027-03-01");
        using var tooLong = await session.Client.GetAsync("/api/admin/availability/days?from=2027-03-01&to=2027-06-01");
        using var unknown = await session.Client.GetAsync($"/api/admin/availability/days?from=2027-03-01&to=2027-03-02&serviceId={Guid.NewGuid()}");
        using var anonymous = await _factory.CreateClient().GetAsync("/api/admin/availability/days?from=2027-03-01&to=2027-03-02");

        Assert.Equal(HttpStatusCode.BadRequest, reversed.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, tooLong.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, unknown.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, anonymous.StatusCode);
    }

    public void Dispose() => _factory.Dispose();
}
