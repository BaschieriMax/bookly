using Bookly.Api.Data;
using Bookly.Api.DTOs.Admin;
using Bookly.Api.Entities;
using Bookly.Api.Infrastructure.Http;
using Microsoft.EntityFrameworkCore;

namespace Bookly.Api.Services.Admin;

/// <summary>
/// Weekly opening hours of the current tenant (DEC-051). Everyone in the business can read them
/// (staff use them in "Orari e assenze"); only owners change them. Changing them never touches
/// the hours of existing staff members.
/// </summary>
public sealed class OpeningHoursService(AppDbContext db, AdminContext admin)
{
    public async Task<IReadOnlyList<WorkingIntervalDto>> GetAsync(CancellationToken cancellationToken) =>
        await db.OpeningHours
            .AsNoTracking()
            .OrderBy(o => o.DayOfWeek).ThenBy(o => o.StartLocal)
            .Select(o => new WorkingIntervalDto((int)o.DayOfWeek, o.StartLocal, o.EndLocal))
            .ToListAsync(cancellationToken);

    /// <summary>Replaces the whole week. Intervals must not overlap on the same day.</summary>
    public async Task<ServiceResult<IReadOnlyList<WorkingIntervalDto>>> ReplaceAsync(
        SaveWorkingHoursRequest request, CancellationToken cancellationToken)
    {
        var ordered = WeeklyIntervals.Normalize(request.Intervals);
        if (ordered is null)
        {
            return ServiceResult<IReadOnlyList<WorkingIntervalDto>>.Fail(
                StatusCodes.Status400BadRequest, ErrorCodes.OverlappingHours, "Intervals must end after they start and must not overlap.");
        }

        // Delete + insert atomically. With a retrying execution strategy the transaction must run inside it.
        var strategy = db.Database.CreateExecutionStrategy();
        await strategy.ExecuteAsync(async () =>
        {
            db.ChangeTracker.Clear();
            await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
            await db.OpeningHours.ExecuteDeleteAsync(cancellationToken);
            db.OpeningHours.AddRange(ordered.Select(i => new OpeningHours
            {
                Id = Guid.CreateVersion7(),
                TenantId = admin.TenantId,
                DayOfWeek = (DayOfWeek)i.DayOfWeek,
                StartLocal = i.Start,
                EndLocal = i.End,
            }));
            await db.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
        });

        return ServiceResult<IReadOnlyList<WorkingIntervalDto>>.Ok(ordered);
    }
}
