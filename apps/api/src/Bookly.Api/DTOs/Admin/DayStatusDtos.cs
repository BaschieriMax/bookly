namespace Bookly.Api.DTOs.Admin;

/// <summary>
/// One day of the business's date pickers (DEC-056). Status: "Free", "Full", "Closed" (business
/// closure, with its kind and label), "Off" (nobody asked about works that weekday), "Absent"
/// (whoever works is on time off all day) or "Past" (before today, neither closed nor off).
/// </summary>
public sealed record DayStatusDto(DateOnly Date, string Status, string? ClosureKind, string? ClosureLabel);

public sealed record DayStatusesDto(DateOnly Today, IReadOnlyList<DayStatusDto> Days);
