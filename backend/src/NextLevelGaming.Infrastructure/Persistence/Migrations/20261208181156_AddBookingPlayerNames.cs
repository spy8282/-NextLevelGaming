using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace NextLevelGaming.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddBookingPlayerNames : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "PlayerOneName",
                table: "Bookings",
                type: "nvarchar(max)",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "PlayerTwoName",
                table: "Bookings",
                type: "nvarchar(max)",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "PlayerOneName",
                table: "Bookings");

            migrationBuilder.DropColumn(
                name: "PlayerTwoName",
                table: "Bookings");
        }
    }
}
