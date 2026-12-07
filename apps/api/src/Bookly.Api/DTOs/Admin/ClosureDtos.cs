using System.ComponentModel.DataAnnotations;

namespace Bookly.Api.DTOs.Admin;

/// <summary>Whole local days, both inclusive, on which the business is closed (DEC-054).</summary>
public sealed record ClosureDto(Guid Id, DateOnly StartDate, DateOnly EndDate, string Kind, string? Label);

/// <summary>Kind: Vacation (ferie), Holiday (festività) or Other.</summary>
public sealed record CreateClosureRequest(
    [Required] DateOnly StartDate,
    [Required] DateOnly EndDate,
    [Required, RegularExpression("^(Vacation|Holiday|Other)$")] string Kind,
    [MaxLength(60)] string? Label);

/// <summary>Created closure plus how many confirmed appointments fall on those days (the owner should move them).</summary>
public sealed record CreatedClosureDto(ClosureDto Closure, int ConflictingAppointments);
