import type { Exercise, LanguageId, Lesson } from './types';
import { englishCourseStories, storyExerciseGuidance, type StoryProp } from './story-course-en';

export interface LessonStoryScene {
  /** Título curto do momento da história, apresentado antes do contexto. */
  title: string;
  text: string;
  character: 'ana' | 'nori' | 'sam';
  prop?: StoryProp;
}

/**
 * Camada editorial opcional por exercício. Não modifica perguntas, respostas,
 * identificadores, ordem, snapshots ou o formato dos pacotes existentes.
 * Histórias são ativadas apenas no idioma e na lição para os quais foram escritas.
 */
const scenes: Record<string, Record<string, LessonStoryScene>> = {
  'en:greetings': {
    'greetings-e1': { title: 'A chegada', text: 'De manhã, a Ana e a Nori chegam a um encontro de línguas. A Ana aproxima-se para cumprimentar alguém.', character: 'ana' },
    'greetings-e2': { title: 'Uma apresentação', text: 'A Ana quer dizer o seu nome em inglês. Ajuda-a a apresentar-se.', character: 'ana' },
    'greetings-e3': { title: 'As palavras certas', text: 'A Nori ajuda a Ana a organizar as palavras da apresentação.', character: 'nori' },
    'greetings-e4': { title: 'Preparar a conversa', text: 'Antes de conhecerem mais pessoas, praticam expressões que podem precisar no encontro.', character: 'nori' },
    'greetings-e5': { title: 'Conhecer o Sam', text: 'O Sam apresenta-se à Ana. Como pode ela continuar a conversa?', character: 'sam' },
    'greetings-e6': { title: 'Ouvir com atenção', text: 'A Nori ouve uma saudação no encontro. Escuta para perceber o que foi dito.', character: 'nori' },
    'greetings-e7': { title: 'Como estás?', text: 'O Sam pergunta à Ana como ela está. Ajuda-a a completar a resposta.', character: 'ana' },
  },
  'en:numbers-time': {
    'numbers-time-e1': { title: 'Planear o encontro', text: 'A Ana e a Nori combinam uma viagem para se encontrarem com o Sam. Primeiro, praticam como dizer as horas.', character: 'ana' },
    'numbers-time-e2': { title: 'Horas certas', text: 'Na estação, a Nori encontra horários com horas certas. Ajuda-a a completar a frase.', character: 'nori' },
    'numbers-time-e3': { title: 'Atenção ao anúncio', text: 'Ouve o anúncio na estação para perceber a hora de partida do comboio.', character: 'nori' },
    'numbers-time-e4': { title: 'Organizar o horário', text: 'Enquanto esperam, o Sam propõe outro exemplo de hora. Organiza as palavras.', character: 'sam' },
    'numbers-time-e5': { title: 'Mais um horário', text: 'A Ana consulta outro horário no painel. Como se diz esta hora em inglês?', character: 'ana' },
    'numbers-time-e6': { title: 'Palavras para viajar', text: 'Antes de partirem, os amigos revêm alguns números e palavras úteis para ler horários.', character: 'nori' },
  },
  'en:family': {
    'family-e1': { title: 'Pessoas importantes', text: 'No encontro, a Ana começa a falar sobre a família. Ajuda-a a apresentar uma pessoa importante.', character: 'ana' },
    'family-e2': { title: 'Quem é quem?', text: 'O Sam e a Nori praticam palavras para falar de familiares e amigos.', character: 'sam' },
    'family-e3': { title: 'Descrever alguém', text: 'A Ana quer descrever o irmão. Como pode dizer esta frase em inglês?', character: 'ana' },
    'family-e4': { title: 'Onde moram?', text: 'Os amigos falam dos lugares onde vivem. Completa a frase com o verbo certo.', character: 'nori' },
    'family-e5': { title: 'Conhecer a Mia', text: 'A Mia também participa no encontro. Lê a apresentação dela para conhecer a sua família.', character: 'sam' },
    'family-e6': { title: 'Uma descrição simpática', text: 'Para terminar, a Nori propõe mais uma frase sobre uma familiar. Organiza as palavras.', character: 'nori' },
  },
  'en:food-drinks': {
    'food-drinks-e1': { title: 'Hora de uma pausa', text: 'Depois do encontro, a Ana, o Sam e a Nori param para comer. Começam por falar de como se sentem.', character: 'ana' },
    'food-drinks-e2': { title: 'Ouvir o pedido', text: 'No balcão, ouvem alguém fazer um pedido. Escuta para descobrir o que foi pedido.', character: 'nori' },
    'food-drinks-e3': { title: 'O que gostas?', text: 'O Sam e a Ana falam dos alimentos de que gostam. Ajuda a dizer esta preferência em inglês.', character: 'sam' },
    'food-drinks-e4': { title: 'Pedir com educação', text: 'A Ana pratica uma forma educada de fazer um pedido. Coloca as palavras em ordem.', character: 'ana' },
    'food-drinks-e5': { title: 'Rever o menu', text: 'A Nori ajuda os amigos a rever os nomes dos alimentos e bebidas.', character: 'nori' },
    'food-drinks-e6': { title: 'Um último pedido', text: 'Antes de irem embora, o Sam pratica como pedir água com educação.', character: 'sam' },
  },
};

export function lessonStoryScene(languageId: LanguageId | undefined, lessonId: string, exerciseId: string, exercise?: Exercise): LessonStoryScene | undefined {
  const key = `${languageId ?? 'en'}:${lessonId}`;
  const authored = scenes[key]?.[exerciseId];
  if (authored) return authored;
  if ((languageId ?? 'en') !== 'en' || !exercise || exercise.id !== exerciseId) return undefined;
  const plan = englishCourseStories[lessonId];
  const suffix = exerciseId.match(/-e([1-9]\d*)$/);
  if (!plan || !suffix || exerciseId !== `${lessonId}-e${suffix[1]}`) return undefined;
  const guidance = storyExerciseGuidance[exercise.type];
  if (!guidance) return undefined;
  const characters: LessonStoryScene['character'][] = ['ana', 'nori', 'sam'];
  return { title: plan.title, text: `${plan.setting} ${guidance}`, character: characters[(Number(suffix[1]) - 1) % characters.length], prop: plan.prop };
}

/** A revisão aponta para vocabulário já existente na lição, sem criar palavras paralelas. */
const recaps: Record<string, { title: string; text: string; terms: string[] }> = {
  'en:greetings': {
    title: 'O encontro da Ana e da Nori',
    text: 'Na história, a Ana conhece o Sam e pratica saudações e apresentações. Podes rever estas expressões:',
    terms: ['good morning', 'My name is', 'How are you?'],
  },
  'en:numbers-time': {
    title: 'Uma viagem com horas marcadas',
    text: 'Na história, os amigos praticam horas e consultam horários. Revê estas expressões:',
    terms: ['What time is it?', 'half past', 'quarter past'],
  },
  'en:family': {
    title: 'Conversas sobre a família',
    text: 'No encontro, os amigos falam de pessoas importantes e conhecem a Mia. Revê estas palavras:',
    terms: ['mother', 'brother', 'friend'],
  },
  'en:food-drinks': {
    title: 'Uma pausa para comer',
    text: 'Na história, os amigos falam de comida e praticam pedidos educados. Revê estas palavras:',
    terms: ['bread', 'water', 'hungry'],
  },
};

export function lessonStoryRecap(languageId: LanguageId | undefined, lessonId: string, lesson?: Lesson) {
  const explicit = recaps[`${languageId ?? 'en'}:${lessonId}`];
  if (explicit) return explicit;
  if ((languageId ?? 'en') !== 'en' || lesson?.id !== lessonId || lesson.languageId !== 'en') return undefined;
  const plan = englishCourseStories[lessonId];
  if (!plan) return undefined;
  return {
    title: plan.title,
    text: 'Na história, os amigos exploram este tema. Revê algumas palavras desta lição:',
    terms: lesson.vocabulary.slice(0, 3).map((item) => item.term),
  };
}
