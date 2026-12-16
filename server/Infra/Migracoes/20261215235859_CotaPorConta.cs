using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace RpgTabuleiro.Server.Infra.Migracoes
{
    /// <inheritdoc />
    public partial class CotaPorConta : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "cota_mb",
                table: "contas",
                type: "integer",
                nullable: false,
                defaultValue: 60);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "cota_mb",
                table: "contas");
        }
    }
}
