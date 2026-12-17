// ===========================================================
//  Testes do motor de regras.  Rode com:  dotnet run
//  Cada Teste(...) é independente. Se algo quebrar depois de
//  mexer em Regras.cs, o nome do teste diz o que mudou.
//  Os testes ficam em Testes/, um arquivo por área; os ajudantes
//  (Teste, Igual, Verdade, Duelo...) em Ajuda.cs.
// ===========================================================

TestesGrade.Rodar();
TestesDados.Rodar();
TestesCombate.Rodar();
TestesEfeitos.Rodar();
TestesMesa.Rodar();
TestesSkills.Rodar();
TestesBau.Rodar();
TestesCriacao.Rodar();
TestesLados.Rodar();
TestesConcentracao.Rodar();
TestesMaestria.Rodar();
TestesDnd.Rodar();
TestesDndFicha.Rodar();
TestesGrandes.Rodar();
TestesContas.Rodar();
TestesEspaco.Rodar();

Console.WriteLine($"\n{Ajuda.ok} passaram, {Ajuda.falhas} falharam.\n");
return Ajuda.falhas == 0 ? 0 : 1;
