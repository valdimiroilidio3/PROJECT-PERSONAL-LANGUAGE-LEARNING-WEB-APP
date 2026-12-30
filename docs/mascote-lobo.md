# Mascote da Lumio

A saudação padrão usa o protótipo Lottie em `public/images/lottie/nori-boas-vindas.json`, criado a partir da pose anterior. O braço, a cauda e as pálpebras são camadas animadas; a respiração é subtil. É uma animação experimental baseada em imagens recortadas, não um modelo 3D nem uma animação profissional quadro a quadro. A imagem WebP estática da mesma pose e o PNG equivalente servem de fallback. O leitor e o JSON só são carregados quando a saudação deve animar; se a página ficar oculta ou o movimento reduzido estiver ativo, a versão estática é apresentada. Aguarda a saída da splash e não reinicia ao regressar de um separador oculto.

Os outros cenários ainda não foram convertidos para Lottie e mantêm os recursos anteriores. As 55 animações estão disponíveis em `public/images/mascote/` e listadas em `lib/mascot-scenarios.ts`. Cada cenário tem uma versão WebP animada (256 × 256, uma reprodução) e outra estática (`-static.webp`). Os GIFs 4K originais foram entregues separadamente em ZIP; não são necessários para executar a aplicação. As animações reutilizam o mesmo lobo articulado e movimentos partilhados; não são vídeos gerados.

`Mascot` mantém as props existentes (`mood`, `lively` e `motion`) e aceita `scenario` para selecionar uma das 55 situações. Sem um evento de movimento, mostra uma imagem estática. Com `motion` ou `lively`, reproduz uma vez; com movimento reduzido, usa a versão estática. Nos cenários que ainda usam WebP, a falha da animação recorre à imagem estática e depois ao PNG anterior. A pré-cache das imagens de fallback é opcional; o JSON Lottie é cacheado após a primeira utilização bem-sucedida.

## Eventos ligados à interface

- Boas-vindas e apresentação da Nori; regresso ao painel.
- Preparação da aplicação e do curso; erro de armazenamento ou de gravação.
- Início e conclusão da lição; resposta certa e resposta incorreta.
- Cenários consoante o tipo de exercício: leitura, audição, diálogo, tradução, escrita, lacunas, correspondência e raciocínio.
- Resumo da revisão e página de progresso.

Os restantes cenários ficam disponíveis no componente para funcionalidades ou eventos futuros. Não foram criados eventos fictícios de moedas, vidas recuperadas ou tempo esgotado só para apresentar uma animação. Algumas ilustrações de cenários antigas permanecem na aplicação; a substituição do componente da mascote não altera essas imagens.
