using Bookly.Api.Auth.Policies;
using Bookly.Api.DTOs.Admin;
using Bookly.Api.Services.Admin;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Bookly.Api.Controllers;

/// <summary>Closures of the whole business for holidays and public holidays (DEC-054, owner only).</summary>
[ApiController]
[Route("api/admin/closures")]
[Authorize(Policy = Policies.TenantOwner)]
[Produces("application/json")]
public sealed class AdminClosuresController(ClosureService closures) : ControllerBase
{
    [HttpGet]
    public Task<IReadOnlyList<ClosureDto>> List(CancellationToken cancellationToken) => closures.ListAsync(cancellationToken);

    [HttpPost]
    [ProducesResponseType<CreatedClosureDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IResult> Add(CreateClosureRequest request, CancellationToken cancellationToken) =>
        (await closures.AddAsync(request, cancellationToken)).ToResult();

    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IResult> Delete(Guid id, CancellationToken cancellationToken) =>
        (await closures.DeleteAsync(id, cancellationToken)).ToResult();
}
