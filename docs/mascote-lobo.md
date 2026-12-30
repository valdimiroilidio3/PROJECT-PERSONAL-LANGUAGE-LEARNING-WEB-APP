# Mascote articulada

As 55 animações aprovadas estão disponíveis em `public/images/mascote/` e listadas em `lib/mascot-scenarios.ts`. Cada cenário tem uma versão WebP animada (256 × 256, uma reprodução) e outra estática (`-static.webp`). Os GIFs 4K originais foram entregues separadamente em ZIP; não são necessários para executar a aplicação. As animações reutilizam o mesmo lobo articulado e movimentos partilhados; não são vídeos gerados.

`Mascot` mantém as props existentes (`mood`, `lively` e `motion`) e aceita `scenario` para selecionar uma das 55 situações. Sem um evento de movimento, mostra a imagem estática. Com `motion` ou `lively`, reproduz a animação uma vez; com movimento reduzido, usa sempre a imagem estática. Aguarda a saída da splash para que a entrada não aconteça por trás dela. Na falha do recurso, tenta a versão estática do cenário e depois um PNG de boas-vindas compatível com browsers sem WebP; a pré-cache deste PNG e da imagem estática de boas-vindas é opcional.

## Eventos ligados à interface

- Boas-vindas e apresentação da Nori; regresso ao painel.
- Preparação da aplicação e do curso; erro de armazenamento ou de gravação.
- Início e conclusão da lição; resposta certa e resposta incorreta.
- Cenários consoante o tipo de exercício: leitura, audição, diálogo, tradução, escrita, lacunas, correspondência e raciocínio.
- Resumo da revisão e página de progresso.

Os restantes cenários ficam disponíveis no componente para funcionalidades ou eventos futuros. Não foram criados eventos fictícios de moedas, vidas recuperadas ou tempo esgotado só para apresentar uma animação. Algumas ilustrações de cenários antigas permanecem na aplicação; a substituição do componente da mascote não altera essas imagens.
