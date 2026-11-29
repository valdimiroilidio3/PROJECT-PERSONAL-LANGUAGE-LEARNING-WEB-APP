import { describe, expect, it } from 'vitest';
import {
  buildJourney,
  buildSmoothPath,
  walkedRouteEnd,
  completionIdSet,
  isCheckpoint,
  nodeState,
  offsetFor,
  starsFor,
  unitProgress,
  SECTION_SIZE,
} from '../lib/journey';
import { lessonsFor } from '../lib/content/index';
import type { LessonCompletion } from '../lib/types';

const en = lessonsFor('en');
const completion = (lessonId: string): LessonCompletion => ({
  lessonId,
  completedAt: '2026-01-01T10:00:00.000Z',
  correctCount: 6,
  totalExercises: 6,
  xpAwarded: 10,
  durationMs: 60_000,
  mistakes: [],
});

describe('buildJourney (dados reais do currículo)', () => {
  it('ordena as unidades na ordem do currículo e preserva todas as lições exatamente uma vez', () => {
    const units = buildJourney(en);
    // O pack de inglês termina com a lição de exames (A2) depois das B1 —
    // o percurso reproduz a ordem real e cria uma unidade final de checkpoints.
    expect(units.map((unit) => unit.level)).toEqual(['A1', 'A2', 'B1', 'A2']);
    expect(units[3].onlyCheckpoints).toBe(true);
    expect(units[3].title).toBe('Provas e checkpoints');
    expect(units.flatMap((unit) => unit.lessons).map((lesson) => lesson.id)).toEqual(en.map((lesson) => lesson.id));
  });

  it('divide a unidade em partes de no máximo SECTION_SIZE lições, por ordem', () => {
    const units = buildJourney(en);
    const a1 = units[0];
    expect(a1.sections.length).toBeGreaterThanOrEqual(2);
    for (const section of a1.sections) {
      expect(section.nodes.length).toBeLessThanOrEqual(SECTION_SIZE);
    }
    expect(a1.sections[0].nodes[0].lesson.id).toBe(en[0].id);
    expect(a1.sections[0].label).toBe('Parte 1');
  });

  it('marca as lições de simulado como checkpoint', () => {
    const units = buildJourney(en);
    const checkpoints = units.flatMap((unit) => unit.sections).flatMap((section) => section.nodes).filter((node) => node.kind === 'checkpoint');
    expect(checkpoints.length).toBeGreaterThanOrEqual(1);
    expect(isCheckpoint(en.find((lesson) => lesson.category === 'Exames')!)).toBe(true);
  });

  it('índices são determinísticos e correspondem à posição no curso', () => {
    const first = buildJourney(en);
    const second = buildJourney(en);
    expect(first.flatMap((u) => u.sections).flatMap((s) => s.nodes).map((n) => n.index)).toEqual(en.map((_, index) => index));
    expect(first).toEqual(second);
  });

  it('packs de programação usam L1–L3', () => {
    const js = lessonsFor('javascript');
    expect(buildJourney(js).map((unit) => unit.level)).toEqual(['L1', 'L2', 'L3']);
  });
});

describe('offsetFor', () => {
  it('é determinístico', () => {
    for (const index of [0, 1, 2, 7, 16]) {
      expect(offsetFor(index)).toBe(offsetFor(index));
    }
  });
  it('fica dentro de [-1, 1]', () => {
    for (let index = 0; index < 60; index += 1) {
      expect(Math.abs(offsetFor(index))).toBeLessThanOrEqual(1);
    }
  });
});

describe('unitProgress', () => {
  it('reflete só as conclusões reais do pack', () => {
    const units = buildJourney(en);
    const a1 = units[0];
    const none = unitProgress(a1, new Set());
    expect(none).toEqual({ completed: 0, total: a1.lessons.length, percent: 0 });
    const a1Ids = new Set(a1.lessons.map((lesson) => lesson.id));
    const done = unitProgress(a1, a1Ids);
    expect(done.completed).toBe(a1.lessons.length);
    expect(done.percent).toBe(100);
  });
});

describe('nodeState (estados e regras de desbloqueio)', () => {
  it('explica completed/current/available/locked de forma consistente com a ordem do curso', () => {
    expect(nodeState(en[0], en, new Set(), en[0].id)).toBe('current'); // primeira lição, nada concluído
    expect(nodeState(en[0], en, new Set(), en[1].id)).toBe('available'); // desbloqueada, não é a atual
    expect(nodeState(en[1], en, new Set(), en[0].id)).toBe('locked'); // sem pré-requisito
    const afterFirst = completionIdSet([completion(en[0].id)]);
    expect(nodeState(en[0], en, afterFirst, en[1].id)).toBe('completed'); // concluída permanece concluída
    expect(nodeState(en[1], en, afterFirst, en[1].id)).toBe('current'); // desbloqueada e marcada como atual
    expect(nodeState(en[2], en, afterFirst, en[1].id)).toBe('locked');
    const afterAll = new Set(en.map((lesson) => lesson.id));
    expect(en.every((lesson) => nodeState(lesson, en, afterAll, null) === 'completed')).toBe(true);
  });

  it('persistência falhada não desbloqueia nada (deriva só das completions)', () => {
    // Sem registos de conclusão, toda a lição após a primeira continua bloqueada.
    const none = completionIdSet([]);
    expect(en.slice(1).every((lesson) => nodeState(lesson, en, none, en[0].id) === 'locked')).toBe(true);
  });
});


describe('starsFor (estrelas a partir de desempenho real)', () => {
  it('calcula 0–3 estrelas a partir de correctCount/totalExercises', () => {
    expect(starsFor(0, 0)).toBe(0);
    expect(starsFor(2, 6)).toBe(0);
    expect(starsFor(3, 6)).toBe(1);
    expect(starsFor(4, 6)).toBe(1);
    expect(starsFor(5, 6)).toBe(2);
    expect(starsFor(6, 7)).toBe(2);
    expect(starsFor(6, 6)).toBe(3);
    expect(starsFor(10, 10)).toBe(3);
  });
});

describe('buildSmoothPath (rota medida dos nós)', () => {
  const pt = (x: number, y: number, done = false) => ({ x, y, done });

  it('devolve vazio para menos de 2 pontos', () => {
    expect(buildSmoothPath([])).toBe('');
    expect(buildSmoothPath([pt(10, 10)])).toBe('');
  });

  it('a curva passa exatamente por todos os nós (sem desalinhamento fixo)', () => {
    const pts = [pt(24, 0, true), pt(80, 140, true), pt(30, 300), pt(75, 460)];
    const d = buildSmoothPath(pts);
    expect(d.startsWith('M 24 0')).toBe(true);
    // Cada ponto termina um segmento C — a linha liga os centros medidos.
    expect(d).toContain('C ');
    expect(d).toContain('80 140');
    expect(d).toContain('30 300');
    expect(d.endsWith('75 460') || d.includes('75 460')).toBe(true);
    expect(d.split('C ').length - 1).toBe(pts.length - 1);
  });

  it('funciona com 2 pontos (curva degenerada mas válida)', () => {
    const d = buildSmoothPath([pt(0, 0, true), pt(50, 100)]);
    expect(d.startsWith('M 0 0')).toBe(true);
    expect(d).toContain('50 100');
  });

  it('é determinístico — os mesmos pontos produzem sempre o mesmo caminho', () => {
    const pts = [pt(10, 5, true), pt(90, 120), pt(40, 260, true), pt(60, 400)];
    expect(buildSmoothPath(pts)).toBe(buildSmoothPath(pts));
  });
});

describe('walkedRouteEnd (parte percorrida da rota)', () => {
  const pt = (x: number, y: number, done: boolean) => ({ x, y, done });

  it('tudo por concluir → fim 0 (sem falso progresso na linha)', () => {
    expect(walkedRouteEnd([pt(0, 0, false), pt(0, 100, false)])).toBe(0);
  });

  it('estende-se até ao primeiro nó não concluído (alcança a lição atual)', () => {
    const pts = [pt(0, 0, true), pt(0, 100, true), pt(0, 200, false), pt(0, 300, false)];
    expect(walkedRouteEnd(pts)).toBe(2);
  });

  it('tudo concluído → percurso inteiro percorrido', () => {
    const pts = [pt(0, 0, true), pt(0, 100, true), pt(0, 200, true)];
    expect(walkedRouteEnd(pts)).toBe(2);
  });

  it('lista vazia → -1', () => {
    expect(walkedRouteEnd([])).toBe(-1);
  });
});
