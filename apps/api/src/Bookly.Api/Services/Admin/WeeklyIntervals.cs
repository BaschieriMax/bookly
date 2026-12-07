using Bookly.Api.DTOs.Admin;

namespace Bookly.Api.Services.Admin;

/// <summary>Validation shared by staff working hours and the business opening hours.</summary>
internal static class WeeklyIntervals
{
    /// <summary>
    /// The intervals sorted by day and start, or null when one does not end after it starts or
    /// two overlap on the same day.
    /// </summary>
    public static List<WorkingIntervalDto>? Normalize(IEnumerable<WorkingIntervalDto> intervals)
    {
        var ordered = intervals.OrderBy(i => i.DayOfWeek).ThenBy(i => i.Start).ToList();
        for (var i = 0; i < ordered.Count; i++)
        {
            var current = ordered[i];
            var overlapsPrevious = i > 0 && ordered[i - 1].DayOfWeek == current.DayOfWeek && ordered[i - 1].End > current.Start;
            if (current.End <= current.Start || overlapsPrevious)
            {
                return null;
            }
        }

        return ordered;
    }
}
