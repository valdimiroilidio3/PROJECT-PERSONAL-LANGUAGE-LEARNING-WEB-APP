import { createLesson, listen, fill, imageChoice, match, mc, v, word } from './builders';

export const exerciseShowcase = [createLesson({
  id: 'en-weather-workshop', title: 'O tempo: ouvir e observar', subtitle: 'Pratica com imagens e ditado',
  objective: 'Reconhecer e descrever o estado do tempo em inglês.', level: 'A1', category: 'Tempo', minutes: 6, xp: 20,
  vocabulary: [
    v('sunny', 'solarengo', 'It is sunny today.', 'Descreve um dia com sol.'),
    v('rainy', 'chuvoso', 'It is rainy today.', 'Descreve um dia com chuva.'),
    v('cloudy', 'nublado', 'It is cloudy today.', 'Descreve um céu com nuvens.'),
    v('weather', 'tempo', 'The weather is nice.', 'Refere-se às condições atmosféricas.'),
  ],
}, [
  imageChoice('Escolhe a imagem que representa “sunny”.', [
    { id: 'rainy', src: '/images/exercises/rainy.svg', alt: 'Nuvem com chuva' },
    { id: 'sunny', src: '/images/exercises/sunny.svg', alt: 'Sol num céu azul' },
    { id: 'cloudy', src: '/images/exercises/cloudy.svg', alt: 'Céu com nuvem' },
  ], 1, '“Sunny” significa solarengo.'),
  listen('It is sunny today.', 'Como está o tempo?', ['It is sunny today.', 'It is cloudy today.', 'It is rainy today.'], 0, 'Usa “It is” seguido de “sunny” para descrever o tempo.'),
  fill('It is ____ today. (chuvoso)', ['rainy'], '“Rainy” significa chuvoso.'),
  word(['cloudy', 'is', 'It', 'today'], 'It is cloudy today', 'A ordem é “It is” + adjetivo + “today”.'),
  match([{ term: 'sunny', translation: 'solarengo' }, { term: 'rainy', translation: 'chuvoso' }, { term: 'cloudy', translation: 'nublado' }], 'Cada adjetivo descreve uma condição atmosférica.'),
  mc('O que significa “weather”?', ['tempo atmosférico', 'relógio', 'estação de comboios'], 0, '“Weather” refere-se ao tempo atmosférico.'),
])];
