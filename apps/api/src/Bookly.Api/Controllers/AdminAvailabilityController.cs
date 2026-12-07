using Bookly.Api.Auth.Policies;
using Bookly.Api.DTOs.Admin;
using Bookly.Api.Services.Admin;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Bookly.Api.Controllers;

/// <summary>Free, full and closed days for the business's date pickers (DEC-056).</summary>
[ApiController]
[Route("api/admin/availability")]
[Authorize(Policy = Policies.TenantMember)]
[Produces("application/json")]
public sealed class AdminAvailabilityController(DayStatusService dayStatus) : ControllerBase
{
    /// <summary>
    /// Status of each local day in [from, to] (max 62 days). Optional: one staff member, one
    /// service (its length and the staff who offer it), an appointment being moved (its length,
    /// and it does not block itself).
    /// </summary>
    [HttpGet("days")]
    [ProducesResponseType<DayStatusesDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IResult> Days(
        [FromQuery] DateOnly from,
        [FromQuery] DateOnly to,
        [FromQuery] Guid? staffId,
        [FromQuery] Guid? serviceId,
        [FromQuery] Guid? ignoreAppointmentId,
        CancellationToken cancellationToken) =>
        (await dayStatus.GetAsync(from, to, staffId, serviceId, ignoreAppointmentId, cancellationToken)).ToResult();
}
