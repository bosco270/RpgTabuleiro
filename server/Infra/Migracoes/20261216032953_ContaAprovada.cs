using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace RpgTabuleiro.Server.Infra.Migracoes
{
    /// <inheritdoc />
    public partial class ContaAprovada : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "aprovada",
                table: "contas",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            // contas que já existiam também passam pela aprovação; só o administrador já entra aprovado
            migrationBuilder.Sql("UPDATE contas SET aprovada = TRUE WHERE admin;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "aprovada",
                table: "contas");
        }
    }
}
