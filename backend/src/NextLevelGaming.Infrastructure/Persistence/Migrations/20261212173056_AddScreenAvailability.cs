using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace NextLevelGaming.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddScreenAvailability : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "GamingScreens",
                columns: table => new
                {
                    Number = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_GamingScreens", x => x.Number);
                });

            migrationBuilder.CreateTable(
                name: "ScreenMaintenance",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ScreenNumber = table.Column<int>(type: "int", nullable: false),
                    StartsAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    EndsAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ScreenMaintenance", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ScreenMaintenance_GamingScreens_ScreenNumber",
                        column: x => x.ScreenNumber,
                        principalTable: "GamingScreens",
                        principalColumn: "Number",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.InsertData(
                table: "GamingScreens",
                column: "Number",
                values: new object[]
                {
                    1,
                    2,
                    3,
                    4
                });

            migrationBuilder.CreateIndex(
                name: "IX_Bookings_ScreenNumber_BookingDate_StartTime",
                table: "Bookings",
                columns: new[] { "ScreenNumber", "BookingDate", "StartTime" });

            migrationBuilder.CreateIndex(
                name: "IX_ScreenMaintenance_ScreenNumber_StartsAt",
                table: "ScreenMaintenance",
                columns: new[] { "ScreenNumber", "StartsAt" });

            migrationBuilder.AddForeignKey(
                name: "FK_Bookings_GamingScreens_ScreenNumber",
                table: "Bookings",
                column: "ScreenNumber",
                principalTable: "GamingScreens",
                principalColumn: "Number",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Bookings_GamingScreens_ScreenNumber",
                table: "Bookings");

            migrationBuilder.DropTable(
                name: "ScreenMaintenance");

            migrationBuilder.DropTable(
                name: "GamingScreens");

            migrationBuilder.DropIndex(
                name: "IX_Bookings_ScreenNumber_BookingDate_StartTime",
                table: "Bookings");
        }
    }
}
