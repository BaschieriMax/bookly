using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Bookly.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddOpeningHours : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "OpeningHours",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: false),
                    DayOfWeek = table.Column<int>(type: "integer", nullable: false),
                    StartLocal = table.Column<TimeOnly>(type: "time without time zone", nullable: false),
                    EndLocal = table.Column<TimeOnly>(type: "time without time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_OpeningHours", x => x.Id);
                    table.CheckConstraint("CK_OpeningHours_Day", "\"DayOfWeek\" BETWEEN 0 AND 6");
                    table.CheckConstraint("CK_OpeningHours_Range", "\"EndLocal\" > \"StartLocal\"");
                    table.ForeignKey(
                        name: "FK_OpeningHours_Tenants_TenantId",
                        column: x => x.TenantId,
                        principalTable: "Tenants",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_OpeningHours_TenantId_DayOfWeek",
                table: "OpeningHours",
                columns: new[] { "TenantId", "DayOfWeek" });

            // Existing businesses start with the week of their first staff member in the list
            // (active first, then SortOrder) that has any hours (DEC-051). The owner corrects it if needed.
            migrationBuilder.Sql(
                """
                INSERT INTO "OpeningHours" ("Id", "TenantId", "DayOfWeek", "StartLocal", "EndLocal")
                SELECT gen_random_uuid(), w."TenantId", w."DayOfWeek", w."StartLocal", w."EndLocal"
                FROM "WorkingHours" w
                JOIN (
                    SELECT DISTINCT ON (s."TenantId") s."Id"
                    FROM "StaffMembers" s
                    WHERE EXISTS (SELECT 1 FROM "WorkingHours" h WHERE h."StaffMemberId" = s."Id")
                    ORDER BY s."TenantId", s."IsActive" DESC, s."SortOrder", s."Id"
                ) first_staff ON first_staff."Id" = w."StaffMemberId";
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "OpeningHours");
        }
    }
}
