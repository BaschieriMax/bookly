using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Bookly.Api.Entities;
using Bookly.Api.IntegrationTests.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace Bookly.Api.IntegrationTests;

/// <summary>
/// DEC-051: opening hours of the business, copied into every new staff member and shown on the public page.
/// DEC-053: when they change, the owner can apply them to the staff members they tick.
/// </summary>
[Collection(DatabaseCollection.Name)]
public sealed class OpeningHoursTests(PostgresFixture database) : IDisposable
{
    private const string Path = "/api/admin/opening-hours";

    private readonly BooklyApiFactory _factory = new(database);

    private sealed record Shop(Tenant Tenant, StaffMember Staff, AppUser Owner);

    private static readonly object Week = new
    {
        intervals = new[]
        {
            new { dayOfWeek = 1, start = "14:30", end = "19:00" },
            new { dayOfWeek = 1, start = "09:00", end = "13:00" },
            new { dayOfWeek = 6, start = "09:00", end = "13:00" },
        },
    };

    private async Task<Shop> ArrangeShopAsync()
    {
        await using var db = database.CreateDbContext();
        var tenant = await TestData.AddTenantAsync(db);
        var staff = await TestData.AddStaffAsync(db, tenant.Id, "Luca");
        await TestData.AddWorkingHoursAsync(db, tenant.Id, staff.Id, DayOfWeek.Tuesday, new TimeOnly(10, 0), new TimeOnly(12, 0));
        var owner = await TestUsers.CreateAsync(_factory, memberships: (tenant.Id, TenantRole.Owner));
        return new Shop(tenant, staff, owner);
    }

    private static async Task<JsonElement> JsonAsync(HttpResponseMessage response) =>
        await response.Content.ReadFromJsonAsync<JsonElement>();

    private static string[] Describe(JsonElement intervals) =>
        [.. intervals.EnumerateArray().Select(i => $"{i.GetProperty("dayOfWeek").GetInt32()} {i.GetProperty("start").GetString()}-{i.GetProperty("end").GetString()}")];

    [Fact]
    public async Task Owner_saves_the_opening_hours_and_overlaps_are_rejected()
    {
        var shop = await ArrangeShopAsync();
        using var session = await TestUsers.LoginAsync(_factory, shop.Owner);

        var empty = await session.Client.GetFromJsonAsync<JsonElement>(Path);
        Assert.Equal(0, empty.GetArrayLength());

        using var overlapping = await session.SendAsync(HttpMethod.Put, Path, new
        {
            intervals = new[] { new { dayOfWeek = 1, start = "09:00", end = "13:00" }, new { dayOfWeek = 1, start = "12:00", end = "18:00" } },
        });
        Assert.Equal(HttpStatusCode.BadRequest, overlapping.StatusCode);
        Assert.Equal("admin.overlapping_hours", (await JsonAsync(overlapping)).GetProperty("code").GetString());

        using var saved = await session.SendAsync(HttpMethod.Put, Path, Week);
        Assert.Equal(HttpStatusCode.OK, saved.StatusCode);

        var hours = await session.Client.GetFromJsonAsync<JsonElement>(Path);
        Assert.Equal(["1 09:00:00-13:00:00", "1 14:30:00-19:00:00", "6 09:00:00-13:00:00"], Describe(hours));
    }

    [Fact]
    public async Task A_new_staff_member_starts_with_the_opening_hours_and_existing_ones_keep_theirs()
    {
        var shop = await ArrangeShopAsync();
        using var session = await TestUsers.LoginAsync(_factory, shop.Owner);
        using var saved = await session.SendAsync(HttpMethod.Put, Path, Week);
        Assert.Equal(HttpStatusCode.OK, saved.StatusCode);

        using var created = await session.PostAsync("/api/admin/staff", new { displayName = "Giulia", isActive = true, sortOrder = 2, serviceIds = Array.Empty<Guid>() });
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var staffId = (await JsonAsync(created)).GetProperty("id").GetGuid();

        var newHours = await session.Client.GetFromJsonAsync<JsonElement>($"/api/admin/staff/{staffId}/working-hours");
        Assert.Equal(["1 09:00:00-13:00:00", "1 14:30:00-19:00:00", "6 09:00:00-13:00:00"], Describe(newHours));

        var existingHours = await session.Client.GetFromJsonAsync<JsonElement>($"/api/admin/staff/{shop.Staff.Id}/working-hours");
        Assert.Equal(["2 10:00:00-12:00:00"], Describe(existingHours));

        // Editing the copy never changes the template.
        using var edited = await session.SendAsync(HttpMethod.Put, $"/api/admin/staff/{staffId}/working-hours", new { intervals = Array.Empty<object>() });
        Assert.Equal(HttpStatusCode.OK, edited.StatusCode);
        Assert.Equal(3, (await session.Client.GetFromJsonAsync<JsonElement>(Path)).GetArrayLength());
    }

    [Fact]
    public async Task Without_opening_hours_a_new_staff_member_starts_closed()
    {
        var shop = await ArrangeShopAsync();
        using var session = await TestUsers.LoginAsync(_factory, shop.Owner);

        using var created = await session.PostAsync("/api/admin/staff", new { displayName = "Giulia", isActive = true, sortOrder = 2, serviceIds = Array.Empty<Guid>() });
        var staffId = (await JsonAsync(created)).GetProperty("id").GetGuid();

        var hours = await session.Client.GetFromJsonAsync<JsonElement>($"/api/admin/staff/{staffId}/working-hours");
        Assert.Equal(0, hours.GetArrayLength());
    }

    [Fact]
    public async Task Staff_read_the_opening_hours_but_cannot_change_them()
    {
        var shop = await ArrangeShopAsync();
        var user = await TestUsers.CreateAsync(_factory, memberships: (shop.Tenant.Id, TenantRole.Staff));
        using var session = await TestUsers.LoginAsync(_factory, user);

        using var read = await session.Client.GetAsync(Path);
        Assert.Equal(HttpStatusCode.OK, read.StatusCode);

        using var write = await session.SendAsync(HttpMethod.Put, Path, Week);
        Assert.Equal(HttpStatusCode.Forbidden, write.StatusCode);
    }

    [Fact]
    public async Task Each_business_sees_only_its_own_opening_hours()
    {
        var shop = await ArrangeShopAsync();
        var other = await ArrangeShopAsync();
        using (var ownerSession = await TestUsers.LoginAsync(_factory, shop.Owner))
        {
            using var saved = await ownerSession.SendAsync(HttpMethod.Put, Path, Week);
            Assert.Equal(HttpStatusCode.OK, saved.StatusCode);
        }

        using var otherSession = await TestUsers.LoginAsync(_factory, other.Owner);
        Assert.Equal(0, (await otherSession.Client.GetFromJsonAsync<JsonElement>(Path)).GetArrayLength());

        // Replacing the other business' week deletes only its own rows.
        using var replaced = await otherSession.SendAsync(HttpMethod.Put, Path, new { intervals = new[] { new { dayOfWeek = 3, start = "08:00", end = "12:00" } } });
        Assert.Equal(HttpStatusCode.OK, replaced.StatusCode);

        await using var db = database.CreateDbContext();
        var count = await db.OpeningHours.IgnoreQueryFilters().CountAsync(o => o.TenantId == shop.Tenant.Id);
        Assert.Equal(3, count);
    }

    [Fact]
    public async Task The_public_page_shows_the_opening_hours()
    {
        var shop = await ArrangeShopAsync();
        using (var session = await TestUsers.LoginAsync(_factory, shop.Owner))
        {
            using var saved = await session.SendAsync(HttpMethod.Put, Path, Week);
            Assert.Equal(HttpStatusCode.OK, saved.StatusCode);
        }

        using var client = _factory.CreateClient();
        var tenant = await client.GetFromJsonAsync<JsonElement>($"/api/public/tenants/{shop.Tenant.Slug}");

        Assert.Equal(["1 09:00:00-13:00:00", "1 14:30:00-19:00:00", "6 09:00:00-13:00:00"], Describe(tenant.GetProperty("openingHours")));
    }

    [Fact]
    public async Task Owner_applies_the_new_opening_hours_only_to_the_ticked_staff()
    {
        var shop = await ArrangeShopAsync();
        Guid marcoId;
        await using (var db = database.CreateDbContext())
        {
            var marco = await TestData.AddStaffAsync(db, shop.Tenant.Id, "Marco");
            await TestData.AddWorkingHoursAsync(db, shop.Tenant.Id, marco.Id, DayOfWeek.Wednesday, new TimeOnly(15, 0), new TimeOnly(20, 0));
            marcoId = marco.Id;
        }

        using var session = await TestUsers.LoginAsync(_factory, shop.Owner);
        using var saved = await session.SendAsync(HttpMethod.Put, Path, new
        {
            intervals = new[]
            {
                new { dayOfWeek = 1, start = "14:30", end = "19:00" },
                new { dayOfWeek = 1, start = "09:00", end = "13:00" },
                new { dayOfWeek = 6, start = "09:00", end = "13:00" },
            },
            applyToStaffIds = new[] { shop.Staff.Id, shop.Staff.Id },
        });
        Assert.Equal(HttpStatusCode.OK, saved.StatusCode);

        string[] week = ["1 09:00:00-13:00:00", "1 14:30:00-19:00:00", "6 09:00:00-13:00:00"];
        Assert.Equal(week, Describe(await session.Client.GetFromJsonAsync<JsonElement>(Path)));
        Assert.Equal(week, Describe(await session.Client.GetFromJsonAsync<JsonElement>($"/api/admin/staff/{shop.Staff.Id}/working-hours")));
        Assert.Equal(["3 15:00:00-20:00:00"], Describe(await session.Client.GetFromJsonAsync<JsonElement>($"/api/admin/staff/{marcoId}/working-hours")));

        // An empty week closes the ticked staff member too.
        using var closed = await session.SendAsync(HttpMethod.Put, Path, new { intervals = Array.Empty<object>(), applyToStaffIds = new[] { marcoId } });
        Assert.Equal(HttpStatusCode.OK, closed.StatusCode);
        Assert.Equal(0, (await session.Client.GetFromJsonAsync<JsonElement>($"/api/admin/staff/{marcoId}/working-hours")).GetArrayLength());
        Assert.Equal(week, Describe(await session.Client.GetFromJsonAsync<JsonElement>($"/api/admin/staff/{shop.Staff.Id}/working-hours")));
    }

    [Fact]
    public async Task Staff_of_another_business_cannot_be_ticked_and_nothing_is_saved()
    {
        var shop = await ArrangeShopAsync();
        var other = await ArrangeShopAsync();
        using var session = await TestUsers.LoginAsync(_factory, shop.Owner);

        using var rejected = await session.SendAsync(HttpMethod.Put, Path, new
        {
            intervals = new[] { new { dayOfWeek = 1, start = "09:00", end = "13:00" } },
            applyToStaffIds = new[] { shop.Staff.Id, other.Staff.Id },
        });
        Assert.Equal(HttpStatusCode.NotFound, rejected.StatusCode);
        Assert.Equal("booking.staff_not_found", (await JsonAsync(rejected)).GetProperty("code").GetString());

        Assert.Equal(0, (await session.Client.GetFromJsonAsync<JsonElement>(Path)).GetArrayLength());
        Assert.Equal(["2 10:00:00-12:00:00"], Describe(await session.Client.GetFromJsonAsync<JsonElement>($"/api/admin/staff/{shop.Staff.Id}/working-hours")));

        await using var db = database.CreateDbContext();
        var otherHours = await db.WorkingHours.IgnoreQueryFilters().CountAsync(w => w.StaffMemberId == other.Staff.Id);
        Assert.Equal(1, otherHours);
    }

    public void Dispose() => _factory.Dispose();
}
