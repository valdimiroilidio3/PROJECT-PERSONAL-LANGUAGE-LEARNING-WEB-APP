# Voz e privacidade

O Lumio usa a Web Speech API disponibilizada pelo browser e pelo sistema. As línguas são configuradas em `lib/languages.ts`: en-GB, es-ES, nl-NL, fr-FR, de-DE, sv-SE, nb-NO e it-IT. Os pacotes de programação não ativam estes controlos.

## Ouvir

Os controlos em termos, exemplos e textos de aprendizagem permitem ouvir em velocidade normal ou lenta. O Lumio escolhe apenas vozes que o browser declara com `localService: true`; não usa uma voz de origem desconhecida como alternativa. Se não houver voz local compatível, mostra um aviso. A disponibilidade e o funcionamento offline dependem do browser, do sistema, da voz e da respetiva instalação: instalar ou atualizar uma voz pode requerer internet. A declaração de que uma voz é local é fornecida pelo browser; a aplicação não consegue auditar o motor do sistema.

## Praticar a fala

O botão «Praticar pronúncia» abre a atividade; só o clique posterior em «Falar» pode iniciar o microfone. O Lumio verifica se a API expõe o modo local, pergunta pela disponibilidade do idioma e exige `processLocally = true`. Não inicia reconhecimento quando o browser não permite confirmar esse modo ou quando o pacote local não está instalado. O Lumio não descarrega modelos nem envia gravações a um servidor seu. A proteção depende de o browser respeitar a API que expõe.

A nota de 0 a 100 compara **palavras da transcrição** com a frase, ignorando maiúsculas e pontuação. Não mede fonética, sotaque, ritmo ou entoação, nem substitui uma avaliação de pronúncia. O reconhecimento pode falhar devido ao microfone, ao ruído ou ao modelo instalado. Onde o processamento local não é suportado, a atividade mantém a opção de ouvir, mas não inventa uma nota.

## O que pode precisar de internet

A utilização de síntese e reconhecimento locais não requer uma ligação ativa quando as vozes/modelos já estão instalados e o browser os suporta. Instalação de vozes e modelos, primeira visita, autenticação, sincronização opcional e modos remotos do tutor podem precisar de ligação. O reconhecimento existente no tutor e na prática usa a mesma restrição local; no tutor, o **texto transcrito** pode ser enviado ao serviço de tutor remoto quando o utilizador escolhe esse modo, conforme o fluxo normal do tutor. A app não envia áudio do microfone ao servidor do Lumio.
