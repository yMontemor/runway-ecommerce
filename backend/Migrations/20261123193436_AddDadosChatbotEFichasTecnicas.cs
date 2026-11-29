using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace RunWay.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddDadosChatbotEFichasTecnicas : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "categorias_secundarias",
                table: "PRODUTO",
                type: "jsonb",
                nullable: false,
                defaultValueSql: "'[]'::jsonb");

            migrationBuilder.AddColumn<string>(
                name: "cor",
                table: "PRODUTO",
                type: "character varying(80)",
                maxLength: 80,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "drop_mm",
                table: "PRODUTO",
                type: "numeric(4,1)",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "peso_gramas",
                table: "PRODUTO",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "tecnologias",
                table: "PRODUTO",
                type: "jsonb",
                nullable: false,
                defaultValueSql: "'[]'::jsonb");

            migrationBuilder.CreateTable(
                name: "CONVERSA_CHATBOT",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityAlwaysColumn),
                    codigo = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    cliente_id = table.Column<int>(type: "integer", nullable: false),
                    dt_inicio = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false, defaultValueSql: "NOW()"),
                    dt_ultima_interacao = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false, defaultValueSql: "NOW()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_conversa_chatbot", x => x.id);
                    table.ForeignKey(
                        name: "fk_conversa_chatbot_cliente",
                        column: x => x.cliente_id,
                        principalTable: "CLIENTE",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "PREFERENCIA_CLIENTE",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityAlwaysColumn),
                    cliente_id = table.Column<int>(type: "integer", nullable: false),
                    numeracao_habitual = table.Column<int>(type: "integer", nullable: true),
                    objetivo_principal = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: true),
                    terreno_preferido = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: true),
                    marcas_preferidas = table.Column<string>(type: "jsonb", nullable: false, defaultValueSql: "'[]'::jsonb"),
                    orcamento_maximo = table.Column<decimal>(type: "numeric(10,2)", nullable: true),
                    dt_atualizacao = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false, defaultValueSql: "NOW()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_preferencia_cliente", x => x.id);
                    table.ForeignKey(
                        name: "fk_preferencia_cliente_cliente",
                        column: x => x.cliente_id,
                        principalTable: "CLIENTE",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "MENSAGEM_CHATBOT",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityAlwaysColumn),
                    conversa_id = table.Column<int>(type: "integer", nullable: false),
                    remetente = table.Column<string>(type: "character varying(15)", maxLength: 15, nullable: false),
                    conteudo = table.Column<string>(type: "text", nullable: false),
                    versao_modelo = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: true),
                    produtos_recomendados = table.Column<string>(type: "jsonb", nullable: false, defaultValueSql: "'[]'::jsonb"),
                    dt_envio = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false, defaultValueSql: "NOW()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_mensagem_chatbot", x => x.id);
                    table.CheckConstraint("chk_mensagem_chatbot_remetente", "\"remetente\" IN ('USER', 'ASSISTANT')");
                    table.ForeignKey(
                        name: "fk_mensagem_chatbot_conversa",
                        column: x => x.conversa_id,
                        principalTable: "CONVERSA_CHATBOT",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "AVALIACAO_CHATBOT",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityAlwaysColumn),
                    mensagem_id = table.Column<int>(type: "integer", nullable: false),
                    cliente_id = table.Column<int>(type: "integer", nullable: false),
                    util = table.Column<bool>(type: "boolean", nullable: false),
                    comentario = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    dt_avaliacao = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false, defaultValueSql: "NOW()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_avaliacao_chatbot", x => x.id);
                    table.ForeignKey(
                        name: "fk_avaliacao_chatbot_cliente",
                        column: x => x.cliente_id,
                        principalTable: "CLIENTE",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_avaliacao_chatbot_mensagem",
                        column: x => x.mensagem_id,
                        principalTable: "MENSAGEM_CHATBOT",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_AVALIACAO_CHATBOT_cliente_id",
                table: "AVALIACAO_CHATBOT",
                column: "cliente_id");

            migrationBuilder.CreateIndex(
                name: "uq_avaliacao_chatbot_mensagem",
                table: "AVALIACAO_CHATBOT",
                column: "mensagem_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_conversa_chatbot_cliente_dt",
                table: "CONVERSA_CHATBOT",
                columns: new[] { "cliente_id", "dt_ultima_interacao" });

            migrationBuilder.CreateIndex(
                name: "uq_conversa_chatbot_codigo",
                table: "CONVERSA_CHATBOT",
                column: "codigo",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_mensagem_chatbot_conversa_dt",
                table: "MENSAGEM_CHATBOT",
                columns: new[] { "conversa_id", "dt_envio" });

            migrationBuilder.CreateIndex(
                name: "uq_preferencia_cliente_cliente",
                table: "PREFERENCIA_CLIENTE",
                column: "cliente_id",
                unique: true);

            migrationBuilder.Sql(@"
UPDATE ""PRODUTO"" SET peso_gramas = 219, drop_mm = 8.0, cor = 'Branco', tecnologias = '[""Eleva Pro 2.0"", ""Gripper Plus"", ""Oxitec 2.0"", ""Palmilha NT-X""]'::jsonb, categorias_secundarias = '[""LONGA DISTÂNCIA""]'::jsonb WHERE codigo = 'olympikus_corre_4';
UPDATE ""PRODUTO"" SET peso_gramas = 297, drop_mm = 10.0, cor = 'Branco', tecnologias = '[""Espuma ReactX"", ""Unidades Air Zoom""]'::jsonb, categorias_secundarias = '[]'::jsonb WHERE codigo = 'nike_pegasus_41';
UPDATE ""PRODUTO"" SET peso_gramas = 292, drop_mm = 10.0, cor = 'Preto', tecnologias = '[""Light BOOST V2"", ""Continental Rubber"", ""Linear Energy Push""]'::jsonb, categorias_secundarias = '[]'::jsonb WHERE codigo = 'adidas_ultraboost_5';
UPDATE ""PRODUTO"" SET peso_gramas = 305, drop_mm = 8.0, cor = 'Azul / Verde Neon', tecnologias = '[""PureGEL"", ""FF BLAST PLUS ECO""]'::jsonb, categorias_secundarias = '[""LONGA DISTÂNCIA""]'::jsonb WHERE codigo = 'asics_nimbus_26';
UPDATE ""PRODUTO"" SET peso_gramas = 190, drop_mm = 6.0, cor = 'Vermelho', tecnologias = '[""ZoomX"", ""Placa Flyplate de carbono""]'::jsonb, categorias_secundarias = '[]'::jsonb WHERE codigo = 'nike_vaporfly_4';
UPDATE ""PRODUTO"" SET peso_gramas = 300, drop_mm = 10.0, cor = 'Vermelho Corrida / Preto', tecnologias = '[""Contagrip"", ""Construção voltada a terreno técnico""]'::jsonb, categorias_secundarias = '[]'::jsonb WHERE codigo = 'salomon_speedcross';
UPDATE ""PRODUTO"" SET peso_gramas = 260, drop_mm = 8.0, cor = 'Preto', tecnologias = '[""PY-VA"", ""Vibram"", ""Oxitec 2.0""]'::jsonb, categorias_secundarias = '[]'::jsonb WHERE codigo = 'olympikus_corre_trilha_3';
UPDATE ""PRODUTO"" SET peso_gramas = 234, drop_mm = 8.0, cor = 'Bege', tecnologias = '[""NT-X 2.0"", ""Oxilite"", ""Gripper""]'::jsonb, categorias_secundarias = '[]'::jsonb WHERE codigo = 'olympikus_corre_turbo';
UPDATE ""PRODUTO"" SET peso_gramas = 217, drop_mm = 8.0, cor = 'Preto / Branco', tecnologias = '[""Oxitec 2.0"", ""Palmilha NT-X"", ""Solado PY-VA"", ""Borracha ULTRAX""]'::jsonb, categorias_secundarias = '[""LONGA DISTÂNCIA""]'::jsonb WHERE codigo = 'olympikus_corre_5';
UPDATE ""PRODUTO"" SET peso_gramas = 325, drop_mm = 10.0, cor = 'Preto', tecnologias = '[""ZoomX"", ""ReactX""]'::jsonb, categorias_secundarias = '[""TREINO DIÁRIO""]'::jsonb WHERE codigo = 'nike_vomero_18';
UPDATE ""PRODUTO"" SET peso_gramas = 263, drop_mm = 10.0, cor = 'Branco', tecnologias = '[""PWRRUN PB""]'::jsonb, categorias_secundarias = '[""TREINO DIÁRIO""]'::jsonb WHERE codigo = 'saucony_triumph_23';
UPDATE ""PRODUTO"" SET peso_gramas = 292, drop_mm = 10.0, cor = 'Azul Claro / Laranja', tecnologias = '[""ZoomX integral""]'::jsonb, categorias_secundarias = '[""TREINO DIÁRIO""]'::jsonb WHERE codigo = 'nike_vomero_plus';
UPDATE ""PRODUTO"" SET peso_gramas = 237, drop_mm = 8.0, cor = 'Amarelo / Rosa', tecnologias = '[""PWRRUN PB"", ""Placa de nylon""]'::jsonb, categorias_secundarias = '[]'::jsonb WHERE codigo = 'saucony_endorphin_speed_5';
UPDATE ""PRODUTO"" SET peso_gramas = 253, drop_mm = 6.0, cor = 'Branco', tecnologias = '[""Lightstrike Pro"", ""Energy Rods 2.0""]'::jsonb, categorias_secundarias = '[""TREINO DIÁRIO""]'::jsonb WHERE codigo = 'adidas_adizero_boston';
UPDATE ""PRODUTO"" SET peso_gramas = 200, drop_mm = 6.0, cor = 'Roxo / Laranja', tecnologias = '[""Lightstrike Pro"", ""Lightstrike"", ""Energy Rods""]'::jsonb, categorias_secundarias = '[]'::jsonb WHERE codigo = 'adidas_adios_pro_4';
UPDATE ""PRODUTO"" SET peso_gramas = 218, drop_mm = 8.0, cor = 'Branco / Laranja', tecnologias = '[""ZoomX"", ""Air Zoom"", ""Placa de carbono""]'::jsonb, categorias_secundarias = '[]'::jsonb WHERE codigo = 'nike_alphafly_3';
UPDATE ""PRODUTO"" SET peso_gramas = 212, drop_mm = 8.0, cor = 'Branco / Azul', tecnologias = '[""PWRRUN PB"", ""Placa de carbono""]'::jsonb, categorias_secundarias = '[]'::jsonb WHERE codigo = 'saucony_endorphin_pro';
UPDATE ""PRODUTO"" SET peso_gramas = 270, drop_mm = 8.0, cor = 'Branco / Laranja', tecnologias = '[""Lightstrike Pro"", ""Energy Rods"", ""Continental""]'::jsonb, categorias_secundarias = '[""COMPETIÇÃO""]'::jsonb WHERE codigo = 'adidas_terrex_agravic';
UPDATE ""PRODUTO"" SET peso_gramas = 300, drop_mm = 9.5, cor = 'Bege', tecnologias = '[""ReactX"", ""All Terrain Compound (ATC)""]'::jsonb, categorias_secundarias = '[]'::jsonb WHERE codigo = 'nike_pegasus_trail';
UPDATE ""PRODUTO"" SET peso_gramas = 262, drop_mm = 6.0, cor = 'Azul Celeste', tecnologias = '[""Infinion""]'::jsonb, categorias_secundarias = '[""LONGA DISTÂNCIA""]'::jsonb WHERE codigo = 'nb_1080v15';
");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "AVALIACAO_CHATBOT");

            migrationBuilder.DropTable(
                name: "PREFERENCIA_CLIENTE");

            migrationBuilder.DropTable(
                name: "MENSAGEM_CHATBOT");

            migrationBuilder.DropTable(
                name: "CONVERSA_CHATBOT");

            migrationBuilder.DropColumn(
                name: "categorias_secundarias",
                table: "PRODUTO");

            migrationBuilder.DropColumn(
                name: "cor",
                table: "PRODUTO");

            migrationBuilder.DropColumn(
                name: "drop_mm",
                table: "PRODUTO");

            migrationBuilder.DropColumn(
                name: "peso_gramas",
                table: "PRODUTO");

            migrationBuilder.DropColumn(
                name: "tecnologias",
                table: "PRODUTO");
        }
    }
}
