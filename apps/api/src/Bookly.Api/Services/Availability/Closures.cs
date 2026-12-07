using Bookly.Api.Data;
using Bookly.Api.Entities;
using Microsoft.EntityFrameworkCore;

namespace Bookly.Api.Services.Availability;

/// <summary>A run of closed local days, both inclusive.</summary>
public sealed record ClosedDays(DateOnly StartDate, DateOnly EndDate, ClosureKind Kind, string? Label)
{
    public bool Contains(DateOnly date) => StartDate <= date && date <= EndDate;
}

/// <summary>Business closures (DEC-054): whole local days on which nobody is bookable online.</summary>
public static class Closures
{
    /// <summary>Closures of the current tenant (query filter) that touch [from, to], in date order.</summary>
    public static async Task<IReadOnlyList<ClosedDays>> LoadAsync(
        AppDbContext db, DateOnly from, DateOnly to, CancellationToken cancellationToken) =>
        await db.TenantClosures.AsNoTracking()
            .Where(c => c.StartDate <= to && c.EndDate >= from)
            .OrderBy(c => c.StartDate).ThenBy(c => c.Id)
            .Select(c => new ClosedDays(c.StartDate, c.EndDate, c.Kind, c.Label))
            .ToListAsync(cancellationToken);

    public static bool IsClosed(this IReadOnlyList<ClosedDays> closures, DateOnly date) =>
        closures.Any(c => c.Contains(date));

    /// <summary>
    /// Joins closures that overlap or follow each other without a gap, so "chiuso fino al" names
    /// the day before the business really reopens. A joined run keeps the kind and label of its
    /// first closure.
    /// </summary>
    public static IReadOnlyList<ClosedDays> Merge(IEnumerable<ClosedDays> closures)
    {
        var merged = new List<ClosedDays>();
        foreach (var closure in closures.OrderBy(c => c.StartDate))
        {
            if (merged.Count > 0 && closure.StartDate <= merged[^1].EndDate.AddDays(1))
            {
                var last = merged[^1];
                if (closure.EndDate > last.EndDate)
                {
                    merged[^1] = last with { EndDate = closure.EndDate };
                }
            }
            else
            {
                merged.Add(closure);
            }
        }

        return merged;
    }
}
