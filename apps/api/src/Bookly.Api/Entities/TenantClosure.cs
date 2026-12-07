namespace Bookly.Api.Entities;

/// <summary>Why the whole business is closed (DEC-054): shown on the public page.</summary>
public enum ClosureKind
{
    /// <summary>"Chiuso per ferie".</summary>
    Vacation,

    /// <summary>"Chiuso per festività".</summary>
    Holiday,

    /// <summary>"Chiuso".</summary>
    Other,
}

/// <summary>
/// Whole local days on which the whole business is closed (holidays, public holidays; DEC-054).
/// No staff member is bookable online on those days, whatever their hours. Dates are the tenant's
/// local dates, both inclusive: unlike <see cref="TimeOff"/> no instant is stored, so a change of
/// time zone keeps the same days closed.
/// </summary>
public class TenantClosure : ITenantOwned
{
    public Guid Id { get; set; }

    public Guid TenantId { get; set; }

    public DateOnly StartDate { get; set; }

    public DateOnly EndDate { get; set; }

    public ClosureKind Kind { get; set; }

    /// <summary>Optional public label, e.g. "Natale".</summary>
    public string? Label { get; set; }

    public DateTimeOffset CreatedAt { get; set; }
}
