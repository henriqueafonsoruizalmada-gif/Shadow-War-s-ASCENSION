# Shadow War’s

Versão local de jogador único. Requer Python 3.11+, base de fusos horários e, para leitura automática do código, Tesseract com inglês instalado.

```sh
python -m pip install -r requirements.txt
python -m uvicorn app:app --port 8040
```

Abra http://127.0.0.1:8040. No segundo terminal, na mesma pasta e com o mesmo ambiente, o responsável pela revisão executa `python revisar.py` e abre o endereço privado impresso. Não compartilhe esse endereço. Recarregue o painel para buscar envios recentes. Para testar com banco temporário, execute `python test_flow.py`.

As atividades reaparecem diariamente à meia-noite de Brasília. Pesos 1, 2 e 3 valem 10, 20 e 30 moedas. O saldo é a soma das aprovações únicas por atividade e dia. Clique na atividade e inclua na foto o papel com o código válido por 15 minutos. Envie até cinco tentativas por código. O revisor precisa conferir o código físico e se o conteúdo comprova a tarefa antes da meia-noite. Recusar permite um novo envio.

Apenas JPEG e PNG estáticos até 10 MB, 25 MP e lado mínimo de 480 px. Conferência de extensão, tipo declarado, assinatura, fim de arquivo, decodificação, contraste, entropia, alguns sinais EXIF, OCR auxiliar, SHA-256 e similaridade visual. Vídeos e documentos não são aceitos nem analisados internamente. As heurísticas podem falhar, inclusive em montagens e conteúdo gerado por IA. O OCR não decide a aprovação.

SQLite local em missoes.sqlite. Foto reduzida para revisão, removida do registro após decisão ou no próximo acesso após virar o dia. Impressões digitais de provas aprovadas persistem. A remoção lógica não garante apagamento físico. Proteja o diretório. Quem controla o computador também controla a revisão e o banco. Não exponha a aplicação na rede sem autenticação, isolamento de contas, controle de acesso e limitação de tráfego.

## Análise automática local

Antes de iniciar o servidor em Linux x86-64, execute `bash instalar-visao.sh` para instalar llama.cpp e Qwen3-VL-2B-Instruct Q8 em .vision (cerca de 2,4 GB). O modelo recebe a foto e o título, sem o código esperado. O servidor compara a transcrição e exige confirmação visual da tarefa. Aprovações automáticas creditam o saldo sem revisão humana. A inferência é probabilística e pode errar, inclusive diante de instruções maliciosas na imagem. Não use para prêmios de valor real.

O prazo de 100 segundos começa após o upload. Uma análise por vez. Falta do modelo, falha, dúvida ou estouro de prazo encaminham a prova para revisão humana, sem prazo garantido. A interface consulta o status a cada três segundos e permite substituir a prova pendente. A revisão manual descrita acima aplica-se aos casos inconclusivos.

## Deck e loja

Abra /#deck e escolha entre 18 unidades e quatro feitiços. Todas as cartas estão liberadas. O custo roxo é de batalha, sem desconto de moedas. Selecione um espaço ou toque na carta para incluí-la. Com sete cartas, escolha qual substituir. Toque em uma carta do deck para removê-la. A ordem e os espaços vazios ficam no SQLite do jogador.
