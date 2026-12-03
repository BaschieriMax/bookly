namespace Bookly.Api.Entities;

/// <summary>
/// Weekly opening interval of the business in its local time (DEC-051). It is a template:
/// a new staff member starts with a copy of it, and the public page shows it. Availability
/// is still computed from each staff member's own <see cref="WorkingHours"/>.
/// </summary>
public class OpeningHours : ITenantOwned
{
    public Guid Id { get; set; }

    public Guid TenantId { get; set; }

    public DayOfWeek DayOfWeek { get; set; }

    public TimeOnly StartLocal { get; set; }

    public TimeOnly EndLocal { get; set; }
}
