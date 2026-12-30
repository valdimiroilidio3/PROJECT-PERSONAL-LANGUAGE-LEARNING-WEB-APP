import type { ExerciseType } from './types';

export type StoryProp = 'viagem' | 'cafe' | 'natureza';
interface CourseStory {
  title: string;
  setting: string;
  prop?: StoryProp;
}

/** Contextos ficcionais editoriais; não são conteúdo dos exercícios nem alteram a avaliação. */
export const englishCourseStories: Record<string, CourseStory> = {
  cafe: { title: 'Uma mesa no café', setting: 'A Ana, o Sam e a Nori imaginam uma visita a um café e praticam como falar com quem os atende.', prop: 'cafe' },
  routines: { title: 'Um dia de cada vez', setting: 'Os amigos conversam sobre hábitos e sobre o que fazem em diferentes momentos do dia.' },
  shopping: { title: 'Uma ida às compras', setting: 'A Ana e o Sam preparam uma visita a uma loja e praticam perguntas úteis sobre roupa e preços.' },
  directions: { title: 'Encontrar o caminho', setting: 'A Nori e os amigos imaginam um passeio pela cidade e treinam como pedir e compreender direções.' },
  travel: { title: 'Preparar a viagem', setting: 'A Ana e o Sam imaginam situações de viagem e revêm palavras para se orientarem.', prop: 'viagem' },
  weather: { title: 'Planos e previsão', setting: 'Os amigos consultam exemplos de previsões para conversar sobre o tempo e as estações.', prop: 'natureza' },
  'en-weather-workshop': { title: 'Observar o céu', setting: 'A Nori e a Ana exploram imagens e frases para descrever diferentes estados do tempo.', prop: 'natureza' },
  'en-body': { title: 'Palavras para o corpo', setting: 'A Ana e a Nori praticam como identificar e falar de partes do corpo.' },
  'en-free-time': { title: 'Depois das aulas', setting: 'O Sam e a Ana trocam ideias sobre passatempos e o que gostam de fazer no tempo livre.' },
  'en-house': { title: 'Uma visita a casa', setting: 'A Ana apresenta exemplos de divisões e objetos enquanto os amigos praticam vocabulário de casa.' },
  'en-clothes': { title: 'Escolher roupa', setting: 'Os amigos imaginam uma visita a uma loja e treinam palavras para roupa e tamanhos.' },
  'en-seasons': { title: 'As quatro estações', setting: 'A Nori e o Sam falam das estações e comparam o que gostam em cada época.', prop: 'natureza' },
  'en-cafe': { title: 'Na pastelaria', setting: 'A Ana e o Sam imaginam pedidos numa pastelaria e praticam como pedir com cortesia.', prop: 'cafe' },
  'en-breakfast': { title: 'Pequeno-almoço', setting: 'Os amigos falam sobre diferentes alimentos e pedidos para a primeira refeição do dia.', prop: 'cafe' },
  'past-experiences': { title: 'Histórias de ontem', setting: 'A Ana e o Sam partilham exemplos de acontecimentos passados e praticam como contá-los.' },
  health: { title: 'Uma conversa sobre saúde', setting: 'Os amigos praticam um diálogo fictício para descrever sintomas e compreender informação numa consulta.' },
  'small-talk': { title: 'Conversa entre colegas', setting: 'O Sam imagina conversas curtas entre colegas sobre o fim de semana e o trabalho.' },
  plans: { title: 'Olhar para amanhã', setting: 'A Ana e a Nori praticam formas de falar sobre planos e possibilidades futuras.' },
  'en-clinic': { title: 'Na farmácia e no médico', setting: 'Os amigos praticam exemplos fictícios de conversas numa farmácia e numa consulta.' },
  'en-sports': { title: 'Tempo para desporto', setting: 'A Nori e o Sam falam de atividades desportivas e de quando as praticam.' },
  'en-chores': { title: 'Dividir tarefas', setting: 'A Ana e o Sam combinam tarefas domésticas e praticam como pedir ajuda.' },
  'en-directions': { title: 'À procura da biblioteca', setting: 'Os amigos imaginam que procuram lugares na cidade e praticam como dar indicações.' },
  'en-transport': { title: 'Usar os transportes', setting: 'A Nori e a Ana preparam uma deslocação e revêm palavras e avisos dos transportes.', prop: 'viagem' },
  'en-bookings': { title: 'Planear uma reserva', setting: 'O Sam e a Ana imaginam reservas e praticam pedidos para mesas e quartos.', prop: 'viagem' },
  'en-school': { title: 'Na escola', setting: 'Os amigos trocam exemplos de conversas sobre disciplinas, horários e exames.' },
  'en-work': { title: 'Um dia de trabalho', setting: 'O Sam e a Ana praticam como falar de profissões, colegas e tarefas.' },
  'en-money': { title: 'Hora de pagar', setting: 'Os amigos imaginam situações de pagamento e praticam palavras relacionadas com dinheiro.' },
  'en-nature': { title: 'Um passeio na natureza', setting: 'A Nori e a Ana exploram exemplos de paisagens e praticam como descrevê-las.', prop: 'natureza' },
  'en-animals': { title: 'Animais por perto', setting: 'Os amigos falam de animais e praticam como os nomear e descrever.', prop: 'natureza' },
  'en-weather': { title: 'Consultar o tempo', setting: 'O Sam e a Nori analisam exemplos de previsões e falam do tempo atmosférico.', prop: 'natureza' },
  'en-recipes': { title: 'Na cozinha', setting: 'A Ana e o Sam exploram o vocabulário usado para ler e explicar receitas.', prop: 'cafe' },
  'en-feelings': { title: 'Como te sentes?', setting: 'Os amigos praticam formas de falar de emoções e de perguntar como alguém se sente.' },
  'en-celebrations': { title: 'Preparar uma festa', setting: 'A Ana e a Nori imaginam uma celebração e praticam palavras e cumprimentos para a ocasião.' },
  'en-weekend-plans': { title: 'Combinar o fim de semana', setting: 'O Sam e a Ana conversam sobre planos e possíveis encontros para o fim de semana.' },
  'en-invitations': { title: 'Fazer um convite', setting: 'Os amigos praticam como convidar alguém e responder com cortesia.' },
  'en-apologies': { title: 'Resolver um atraso', setting: 'A Nori e o Sam praticam como pedir desculpa e responder numa situação de atraso.' },
  'en-tech': { title: 'Ajuda com tecnologia', setting: 'A Ana e o Sam falam de telemóveis e praticam pedidos e palavras de tecnologia.' },
  'en-social-media': { title: 'Nas redes sociais', setting: 'Os amigos exploram vocabulário de redes sociais e leem um exemplo sobre privacidade.' },
  'en-forms': { title: 'Um formulário de exemplo', setting: 'A Nori e a Ana analisam um formulário fictício para praticar os campos habituais.' },
  'en-emergencies': { title: 'Pedir ajuda', setting: 'Os amigos praticam exemplos fictícios de linguagem para pedir ajuda numa emergência.' },
  'en-appointments': { title: 'Marcar na agenda', setting: 'A Ana e o Sam imaginam como combinar horas e gerir compromissos.' },
  opinions: { title: 'Trocar ideias', setting: 'Os amigos praticam como expressar uma opinião e explicar as suas razões.' },
  interview: { title: 'Preparar uma entrevista', setting: 'O Sam e a Ana ensaiam uma entrevista fictícia e praticam linguagem profissional.' },
  'en-meetings': { title: 'Preparar uma reunião', setting: 'A Nori e o Sam exploram expressões para participar numa reunião de trabalho.' },
  'en-opinions': { title: 'Pontos de vista', setting: 'A Ana e o Sam praticam como concordar, discordar e apresentar preferências.' },
  'en-past': { title: 'Contar o que aconteceu', setting: 'Os amigos praticam maneiras de contar acontecimentos e atividades passadas.' },
  'en-advice': { title: 'Conversar sobre conselhos', setting: 'A Ana e o Sam praticam exemplos de linguagem para dar conselhos com cuidado.' },
  'en-stories': { title: 'Uma história para contar', setting: 'A Nori e os amigos exploram expressões que ajudam a organizar uma narrativa.' },
  'en-culture': { title: 'Costumes e conversas', setting: 'A Ana e o Sam exploram exemplos de costumes e conversas quotidianas no Reino Unido.' },
  'en-formal-email': { title: 'Um email de exemplo', setting: 'Os amigos analisam uma mensagem fictícia e praticam linguagem de comunicação formal.' },
};

/** Instruções genéricas por tipo, sem revelar respostas ou inventar conteúdo. */
export const storyExerciseGuidance: Record<ExerciseType, string> = {
  'multiple-choice': 'Escolhe a resposta que melhor se adequa à pergunta.',
  translation: 'Pratica como dizer a frase em inglês.',
  'word-order': 'Organiza as palavras para construir a frase.',
  matching: 'Liga cada termo à respetiva explicação.',
  'fill-blank': 'Completa a frase com a palavra em falta.',
  listening: 'Ouve o exemplo, se o áudio estiver disponível, e responde.',
  dialogue: 'Completa o diálogo com a resposta adequada.',
  sentence: 'Escreve a tua resposta usando o que já aprendeste.',
  reading: 'Lê o exemplo com atenção e responde à pergunta.',
  'image-choice': 'Observa as imagens e escolhe a que corresponde à pergunta.',
};
