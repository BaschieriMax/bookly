using Bookly.Api.Data;
using Bookly.Api.DTOs.Admin;
using Bookly.Api.Entities;
using Bookly.Api.Infrastructure.Http;
using Bookly.Api.Services.Availability;
using Microsoft.EntityFrameworkCore;

namespace Bookly.Api.Services.Admin;

/// <summary>
/// Free, full and closed days for the business's date pickers (DEC-056): the calendar's «Vai a
/// una data», the day strip of «Sposta» and «Nuovo appuntamento», the absences. Same rules as the
/// free times the browser shows (moveModel): 15-minute steps, no minimum notice or horizon, only
/// times not yet past. It only marks days: the API checks every appointment again.
/// </summary>
public sealed class DayStatusService(AppDbContext db, AdminContext admin, AvailabilityService availability, TimeProvider timeProvider)
{
    /// <summary>Step of the free times offered to the business (SLOT_STEP in the web app).</summary>
    public const int SlotStepMinutes = 15;

    public async Task<ServiceResult<DayStatusesDto>> GetAsync(
        DateOnly from, DateOnly to, Guid? staffId, Guid? serviceId, Guid? ignoreAppointmentId, CancellationToken cancellationToken)
    {
        if (to < from || to.DayNumber - from.DayNumber + 1 > AvailabilityService.MaxDaysPerRequest)
        {
            return ServiceResult<DayStatusesDto>.Fail(
                StatusCodes.Status400BadRequest, ErrorCodes.InvalidRange, $"The range must be 1 to {AvailabilityService.MaxDaysPerRequest} days.");
        }

        var tenant = await db.Tenants.AsNoTracking().SingleAsync(t => t.Id == admin.TenantId, cancellationToken);

        // Owners see everybody, a staff member only themselves (like the calendar).
        var staffQuery = db.StaffMembers.AsNoTracking().Where(s => s.IsActive);
        if (!admin.IsOwner)
        {
            staffQuery = staffQuery.Where(s => s.UserId == admin.UserId);
        }

        if (staffId is { } only)
        {
            if (!await db.StaffMembers.AnyAsync(s => s.Id == only, cancellationToken))
            {
                return ServiceResult<DayStatusesDto>.Fail(StatusCodes.Status404NotFound, ErrorCodes.StaffNotFound, "Staff member not found.");
            }

            staffQuery = staffQuery.Where(s => s.Id == only);
        }

        int duration;
        int buffer;
        if (serviceId is { } service)
        {
            var found = await db.Services.AsNoTracking().SingleOrDefaultAsync(s => s.Id == service, cancellationToken);
            if (found is null)
            {
                return ServiceResult<DayStatusesDto>.Fail(StatusCodes.Status404NotFound, ErrorCodes.ServiceNotFound, "Service not found.");
            }

            staffQuery = staffQuery.Where(s => db.StaffServices.Any(x => x.StaffMemberId == s.Id && x.ServiceId == service));
            (duration, buffer) = (found.DurationMinutes, found.BufferMinutes);
        }
        else
        {
            // "Full" without a service: not even the shortest active service fits anywhere.
            var shortest = await db.Services.AsNoTracking()
                .Where(s => s.IsActive)
                .Select(s => (int?)(s.DurationMinutes + s.BufferMinutes))
                .MinAsync(cancellationToken);
            (duration, buffer) = (shortest ?? SlotStepMinutes, 0);
        }

        if (ignoreAppointmentId is { } ignored)
        {
            // Moving an appointment keeps its booked length and buffer, like the API.
            var appointment = await db.Appointments.AsNoTracking()
                .Where(a => a.Id == ignored)
                .Select(a => new { a.StartUtc, a.EndUtc, a.BlockedUntilUtc })
                .SingleOrDefaultAsync(cancellationToken);
            if (appointment is null)
            {
                return ServiceResult<DayStatusesDto>.Fail(StatusCodes.Status404NotFound, ErrorCodes.AppointmentNotFound, "Appointment not found.");
            }

            duration = (int)(appointment.EndUtc - appointment.StartUtc).TotalMinutes;
            buffer = (int)(appointment.BlockedUntilUtc - appointment.EndUtc).TotalMinutes;
        }

        var staffIds = await staffQuery.Select(s => s.Id).ToListAsync(cancellationToken);
        var today = availability.TodayFor(tenant);
        var rules = new SlotRules(
            AvailabilityService.TimeZoneOf(tenant),
            staffIds,
            SlotStepMinutes,
            Math.Max(duration, 1),
            Math.Max(buffer, 0),
            timeProvider.GetUtcNow(),
            DateTimeOffset.MaxValue,
            ignoreAppointmentId);

        var days = await availability.ComputeAsync(rules, from, to, cancellationToken);
        return ServiceResult<DayStatusesDto>.Ok(new DayStatusesDto(
            today,
            [.. days.Values.Select(d => ToDto(d.Day, today))]));
    }

    private static DayStatusDto ToDto(AvailableDay day, DateOnly today)
    {
        var status = day.Status is DayStatus.Free or DayStatus.Full && day.Date < today
            ? "Past"
            : day.Status.ToString();
        return new DayStatusDto(day.Date, status, day.Closure?.Kind.ToString(), day.Closure?.Label);
    }
}
