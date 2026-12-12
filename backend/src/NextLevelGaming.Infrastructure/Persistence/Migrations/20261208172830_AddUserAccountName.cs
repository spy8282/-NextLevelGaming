using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace NextLevelGaming.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddUserAccountName : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Name",
                table: "UserAccounts",
                type: "nvarchar(max)",
                nullable: false,
                defaultValue: "");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Name",
                table: "UserAccounts");
        }
    }
}
