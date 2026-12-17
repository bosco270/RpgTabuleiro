using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace RpgTabuleiro.Server.Infra.Migracoes
{
    /// <inheritdoc />
    public partial class ContaSuspensaUltimoAcesso : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "suspensa",
                table: "contas",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "ultimo_acesso",
                table: "contas",
                type: "timestamp with time zone",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "suspensa",
                table: "contas");

            migrationBuilder.DropColumn(
                name: "ultimo_acesso",
                table: "contas");
        }
    }
}
