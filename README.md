# Teste-infra_one

Simulador de terminal para treinar investigação de incidentes intermediários de infraestrutura, com terminal fictício, documentação local e validação automática.

## Como abrir

Abra o arquivo `index.html` no navegador.

## O que mudou nesta versão

- Todas as 10 missões ficam liberadas desde o início.
- Não existe bloqueio por pré-requisito.
- Você pode fazer em ordem, pular uma missão ou voltar para revisar quando quiser.
- O botão **Guia de estudo** abre uma documentação separada para revisão, sem entregar respostas.
- A validação continua funcionando em cada missão, analisando evidências consultadas, comandos usados e diagnóstico escrito.

## Como estudar sem spoiler

Use apenas a interface do navegador. Não abra `data.enc.js`, porque esse arquivo guarda os dados internos das missões e da validação.

Use a documentação para revisar comandos e método de investigação, não para procurar resposta pronta.

## Arquivos principais

```bash
index.html                # Simulador principal
documentacao-estudo.html  # Guia de estudo sem respostas
style.css                 # Visual do projeto
script.js                 # Lógica do terminal simulado
data.enc.js               # Dados internos das missões e validações
```

## Comandos principais do simulador

```bash
pwd
ls
ls -la
cd
cat
head -n 10 arquivo
tail -n 20 arquivo
grep -n ERROR arquivo
grep -n -C 2 ERROR arquivo
wc -l arquivo
docker ps
docker ps -a
docker logs nome
docker compose ps
docker compose logs servico
df -h
du -sh caminho
systemctl status nome.service
journalctl -u nome.service
clear
```

## Como escrever um bom diagnóstico

Inclua quatro partes:

1. componente afetado;
2. evidência observada;
3. causa provável;
4. impacto no sistema.

Estrutura segura, sem relação direta com as missões:

```txt
O componente X falha por causa de Y. A evidência aparece em Z, e o impacto é W.
```

## Recomendação de uso

Mesmo sem bloqueio, a melhor forma de evoluir é fazer as missões em ordem e só validar quando tiver evidência suficiente. Se travar, abra o `documentacao-estudo.html`, revise o conceito e volte para o terminal.


## Validação por V/F

A versão atual não exige mais escrever um diagnóstico em texto livre. Cada missão tem 5 afirmações de evidência. Investigue no terminal, marque V ou F e valide. Se errar, o sistema mostra quais questões precisam ser revistas, sem entregar o gabarito antes da correção completa.
