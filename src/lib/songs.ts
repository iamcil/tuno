export interface PracticeSong {
  id: string;
  title: string;
  level: "Easy" | "Intermediate";
  tempoMs: number;
  notes: number[];
}

export const PRACTICE_SONGS: PracticeSong[] = [
  {
    id: "twinkle",
    title: "Twinkle, Twinkle, Little Star",
    level: "Easy",
    tempoMs: 420,
    notes: [60, 60, 67, 67, 69, 69, 67, 65, 65, 64, 64, 62, 62, 60],
  },
  {
    id: "ode-to-joy",
    title: "Ode to Joy",
    level: "Easy",
    tempoMs: 380,
    notes: [64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 64, 62, 62],
  },
  {
    id: "mary-lamb",
    title: "Mary Had a Little Lamb",
    level: "Easy",
    tempoMs: 380,
    notes: [
      64, 62, 60, 62, 64, 64, 64, 62, 62, 62, 64, 67, 67, 64, 62, 60, 62, 64,
      64, 64, 64, 62, 62, 64, 62, 60,
    ],
  },
  {
    id: "happy-birthday",
    title: "Happy Birthday",
    level: "Easy",
    tempoMs: 400,
    notes: [
      67, 67, 69, 67, 72, 71, 67, 67, 69, 67, 74, 72, 67, 67, 79, 76, 72, 71,
      69, 77, 77, 76, 72, 74, 72,
    ],
  },
  {
    id: "fur-elise",
    title: "Für Elise (Opening)",
    level: "Intermediate",
    tempoMs: 300,
    notes: [
      76, 75, 76, 75, 76, 71, 74, 72, 69, 60, 64, 69, 71, 64, 68, 71, 72,
    ],
  },
];
