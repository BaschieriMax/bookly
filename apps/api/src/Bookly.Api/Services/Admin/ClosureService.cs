using Bookly.Api.Data;
using Bookly.Api.DTOs.Admin;
using Bookly.Api.Entities;
using Bookly.Api.Infrastructure.Http;
using Bookly.Api.Services.Availability;
using Microsoft.EntityFrameworkCore;

namespace Bookly.Api.Services.Admin;

/// <summary>
/// Closures of the whole business for holidays and public holidays (DEC-054). Owner only. Like
/// staff time off, adding one never cancels appointments: the owner is told how many there are.
/// </summary>
public sealed class ClosureService(AppDbContext db, AdminContext admin, AvailabilityService availability, TimeProvider timeProvider)
{
    /// <summary>Longest closure accepted, in days.</summary>
    public const int MaxDays = 366;

    /// <summary>Closures that ended in the last 30 days stay listed, like time off.</summary>
    public async Task<IReadOnlyList<ClosureDto>> ListAsync(CancellationToken cancellationToken)
    {
        var since = (await TodayAsync(cancellationToken)).AddDays(-30);
        var items = await db.TenantClosures.AsNoTracking()
            .Where(c => c.EndDate >= since)
            .OrderBy(c => c.StartDate)
            .ToListAsync(cancellationToken);
        return [.. items.Select(ToDto)];
    }

    public async Task<ServiceResult<CreatedClosureDto>> AddAsync(CreateClosureRequest request, CancellationToken cancellationToken)
    {
        var tenant = await db.Tenants.AsNoTracking().SingleAsync(t => t.Id == admin.TenantId, cancellationToken);
        var today = availability.TodayFor(tenant);
        if (request.EndDate < request.StartDate || request.EndDate.DayNumber - request.StartDate.DayNumber >= MaxDays)
        {
            return ServiceResult<CreatedClosureDto>.Fail(
                StatusCodes.Status400BadRequest, ErrorCodes.InvalidRange, $"The end must be on or after the start (max {MaxDays} days).");
        }

        if (request.EndDate < today)
        {
            return ServiceResult<CreatedClosureDto>.Fail(
                StatusCodes.Status400BadRequest, ErrorCodes.InPast, "The closure must end today or later.");
        }

        // One closure per day keeps the list readable; adjacent closures are fine (Christmas, then holidays).
        if (await db.TenantClosures.AnyAsync(c => c.StartDate <= request.EndDate && c.EndDate >= request.StartDate, cancellationToken))
        {
            return ServiceResult<CreatedClosureDto>.Fail(
                StatusCodes.Status409Conflict, ErrorCodes.OverlappingClosure, "These days overlap another closure.");
        }

        var closure = new TenantClosure
        {
            Id = Guid.CreateVersion7(),
            TenantId = admin.TenantId,
            StartDate = request.StartDate,
            EndDate = request.EndDate,
            Kind = Enum.Parse<ClosureKind>(request.Kind),
            Label = string.IsNullOrWhiteSpace(request.Label) ? null : request.Label.Trim(),
            CreatedAt = timeProvider.GetUtcNow(),
        };
        db.TenantClosures.Add(closure);
        await db.SaveChangesAsync(cancellationToken);

        var timeZone = AvailabilityService.TimeZoneOf(tenant);
        var start = AvailabilityCalculator.LocalDayInUtc(closure.StartDate, timeZone).Start;
        var end = AvailabilityCalculator.LocalDayInUtc(closure.EndDate, timeZone).End;
        var conflicts = await db.Appointments.CountAsync(
            a => a.Status == AppointmentStatus.Confirmed && a.StartUtc < end && a.EndUtc > start,
            cancellationToken);

        return ServiceResult<CreatedClosureDto>.Ok(new CreatedClosureDto(ToDto(closure), conflicts), StatusCodes.Status201Created);
    }

    public async Task<ServiceResult<bool>> DeleteAsync(Guid id, CancellationToken cancellationToken)
    {
        // The tenant filter makes another tenant's closure simply "not found".
        var deleted = await db.TenantClosures.Where(c => c.Id == id).ExecuteDeleteAsync(cancellationToken);
        return deleted == 0
            ? ServiceResult<bool>.Fail(StatusCodes.Status404NotFound, ErrorCodes.NotFound, "Not found.")
            : ServiceResult<bool>.Ok(true);
    }

    private async Task<DateOnly> TodayAsync(CancellationToken cancellationToken)
    {
        var tenant = await db.Tenants.AsNoTracking().SingleAsync(t => t.Id == admin.TenantId, cancellationToken);
        return availability.TodayFor(tenant);
    }

    private static ClosureDto ToDto(TenantClosure c) => new(c.Id, c.StartDate, c.EndDate, c.Kind.ToString(), c.Label);
}
