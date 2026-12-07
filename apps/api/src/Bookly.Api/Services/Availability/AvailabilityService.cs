using Bookly.Api.Data;
using Bookly.Api.Entities;
using Microsoft.EntityFrameworkCore;

namespace Bookly.Api.Services.Availability;

/// <summary>What a day offers (DEC-056): marked in the date pickers so free days stand out.</summary>
public enum DayStatus
{
    /// <summary>At least one free start time.</summary>
    Free,

    /// <summary>Someone works, but every time is taken (or already past).</summary>
    Full,

    /// <summary>The whole business is closed (DEC-054).</summary>
    Closed,

    /// <summary>Nobody (of the staff asked about) works on that weekday.</summary>
    Off,

    /// <summary>Whoever works that day is away for all of their hours (time off).</summary>
    Absent,
}

public sealed record AvailableDay(DateOnly Date, DayStatus Status, ClosedDays? Closure)
{
    public bool HasSlots => Status == DayStatus.Free;
}

/// <summary>Everything one slot calculation needs besides the days.</summary>
public sealed record SlotRules(
    TimeZoneInfo TimeZone,
    IReadOnlyList<Guid> StaffIds,
    int SlotIntervalMinutes,
    int DurationMinutes,
    int BufferMinutes,
    DateTimeOffset NotBefore,
    DateTimeOffset NotAfter,
    Guid? IgnoreAppointmentId = null);

/// <summary>Loads schedules from the database and delegates the rules to <see cref="AvailabilityCalculator"/>.</summary>
public sealed class AvailabilityService(AppDbContext db, TimeProvider timeProvider)
{
    /// <summary>Longest range accepted by <see cref="GetDaysAsync"/>.</summary>
    public const int MaxDaysPerRequest = 62;

    public static TimeZoneInfo TimeZoneOf(Tenant tenant) => TimeZoneInfo.FindSystemTimeZoneById(tenant.TimeZone);

    public DateOnly TodayFor(Tenant tenant) =>
        DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(timeProvider.GetUtcNow(), TimeZoneOf(tenant)).DateTime);

    public async Task<IReadOnlyList<AvailableSlot>> GetSlotsAsync(
        Tenant tenant, Service service, Guid? staffId, DateOnly date, CancellationToken cancellationToken)
    {
        var days = await ComputeAsync(await PublicRulesAsync(tenant, service, staffId, cancellationToken), date, date, cancellationToken);
        return days[date].Slots;
    }

    public async Task<IReadOnlyList<AvailableDay>> GetDaysAsync(
        Tenant tenant, Service service, Guid? staffId, DateOnly from, DateOnly to, CancellationToken cancellationToken)
    {
        var days = await ComputeAsync(await PublicRulesAsync(tenant, service, staffId, cancellationToken), from, to, cancellationToken);
        return [.. days.Values.Select(d => d.Day)];
    }

    /// <summary>Online booking: the tenant's interval, minimum notice and horizon.</summary>
    private async Task<SlotRules> PublicRulesAsync(Tenant tenant, Service service, Guid? staffId, CancellationToken cancellationToken)
    {
        var now = timeProvider.GetUtcNow();
        return new SlotRules(
            TimeZoneOf(tenant),
            await EligibleStaffAsync(service.Id, staffId, cancellationToken),
            tenant.SlotIntervalMinutes,
            service.DurationMinutes,
            service.BufferMinutes,
            now.AddMinutes(tenant.MinNoticeMinutes),
            now.AddDays(tenant.BookingHorizonDays));
    }

    /// <summary>Staff members who can perform the service (optionally restricted to one).</summary>
    public Task<List<Guid>> EligibleStaffAsync(Guid serviceId, Guid? staffId, CancellationToken cancellationToken) =>
        db.StaffServices
            .Where(s => s.ServiceId == serviceId && s.StaffMember.IsActive && (staffId == null || s.StaffMemberId == staffId))
            .OrderBy(s => s.StaffMember.SortOrder).ThenBy(s => s.StaffMember.DisplayName).ThenBy(s => s.StaffMemberId)
            .Select(s => s.StaffMemberId)
            .ToListAsync(cancellationToken);

    /// <summary>
    /// Free start times and the status of each local day in [from, to]. Public booking and the
    /// business's date pickers (DEC-056) share it, each with its own <see cref="SlotRules"/>.
    /// </summary>
    public async Task<SortedDictionary<DateOnly, (AvailableDay Day, IReadOnlyList<AvailableSlot> Slots)>> ComputeAsync(
        SlotRules rules, DateOnly from, DateOnly to, CancellationToken cancellationToken)
    {
        var timeZone = rules.TimeZone;
        var staffIds = rules.StaffIds;

        var rangeStart = AvailabilityCalculator.LocalDayInUtc(from, timeZone).Start;
        var rangeEnd = AvailabilityCalculator.LocalDayInUtc(to, timeZone).End;

        var hours = await db.WorkingHours
            .AsNoTracking()
            .Where(w => staffIds.Contains(w.StaffMemberId))
            .ToListAsync(cancellationToken);

        var timeOff = (await db.TimeOffs
            .AsNoTracking()
            .Where(t => staffIds.Contains(t.StaffMemberId) && t.StartUtc < rangeEnd && t.EndUtc > rangeStart)
            .Select(t => new { t.StaffMemberId, t.StartUtc, t.EndUtc })
            .ToListAsync(cancellationToken))
            .ToLookup(t => t.StaffMemberId, t => new TimeRange(t.StartUtc, t.EndUtc));

        var appointments = (await db.Appointments
            .AsNoTracking()
            .Where(a => staffIds.Contains(a.StaffMemberId)
                && a.Status == AppointmentStatus.Confirmed
                && a.Id != rules.IgnoreAppointmentId
                && a.StartUtc < rangeEnd
                && a.BlockedUntilUtc > rangeStart)
            .Select(a => new { a.StaffMemberId, a.StartUtc, a.BlockedUntilUtc })
            .ToListAsync(cancellationToken))
            .ToLookup(a => a.StaffMemberId, a => new TimeRange(a.StartUtc, a.BlockedUntilUtc));

        // Closed days (DEC-054) offer nothing, whatever the staff's hours.
        var closures = await Closures.LoadAsync(db, from, to, cancellationToken);

        var result = new SortedDictionary<DateOnly, (AvailableDay, IReadOnlyList<AvailableSlot>)>();
        for (var date = from; date <= to; date = date.AddDays(1))
        {
            if (closures.FirstOrDefault(c => c.Contains(date)) is { } closure)
            {
                result[date] = (new AvailableDay(date, DayStatus.Closed, closure), []);
                continue;
            }

            var day = date;
            var staffDays = staffIds
                .Select(id => new StaffDay(
                    id,
                    [.. hours.Where(h => h.StaffMemberId == id && h.DayOfWeek == day.DayOfWeek)
                        .Select(h => new WorkingInterval(h.StartLocal, h.EndLocal))],
                    [.. timeOff[id], .. appointments[id]]))
                .Where(s => s.Hours.Count > 0)
                .ToList();

            if (staffDays.Count == 0)
            {
                result[date] = (new AvailableDay(date, DayStatus.Off, null), []);
                continue;
            }

            if (staffDays.All(s => IsAwayAllDay(s.Hours, [.. timeOff[s.StaffId]], date, timeZone)))
            {
                result[date] = (new AvailableDay(date, DayStatus.Absent, null), []);
                continue;
            }

            var slots = AvailabilityCalculator.Compute(new AvailabilityRequest(
                date, timeZone, rules.SlotIntervalMinutes, rules.DurationMinutes, rules.BufferMinutes,
                rules.NotBefore, rules.NotAfter, staffDays));
            result[date] = (new AvailableDay(date, slots.Count > 0 ? DayStatus.Free : DayStatus.Full, null), slots);
        }

        return result;
    }

    /// <summary>Every working interval of the day lies inside one time off.</summary>
    private static bool IsAwayAllDay(
        IReadOnlyList<WorkingInterval> hours, IReadOnlyList<TimeRange> timeOff, DateOnly date, TimeZoneInfo timeZone) =>
        timeOff.Count > 0 && hours.All(h =>
        {
            var start = AvailabilityCalculator.ToUtc(date, h.Start, timeZone, roundUpIfInvalid: true)!.Value;
            var end = AvailabilityCalculator.ToUtc(date, h.End, timeZone, roundUpIfInvalid: true)!.Value;
            return timeOff.Any(t => t.Start <= start && t.End >= end);
        });
}
