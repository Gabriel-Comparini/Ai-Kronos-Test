import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

function availabilityForTeacher(
  teacherId: string,
  exclusions: { dayOfWeek: number; lessonNumber: number }[],
) {
  const slots: {
    teacherId: string;
    dayOfWeek: number;
    lessonNumber: number;
    status: string;
  }[] = [];
  for (let day = 1; day <= 5; day++) {
    for (let lesson = 1; lesson <= 6; lesson++) {
      const excluded = exclusions.some((e) => e.dayOfWeek === day && e.lessonNumber === lesson);
      if (!excluded) {
        slots.push({ teacherId, dayOfWeek: day, lessonNumber: lesson, status: "AVAILABLE" });
      }
    }
  }
  return slots;
}

async function main() {
  console.log("[seed] Limpando dados de exemplo anteriores...");
  await db.scheduleEntry.deleteMany();
  await db.schedule.deleteMany();
  await db.schedulePreference.deleteMany();
  await db.teacherAvailability.deleteMany();
  await db.subject.deleteMany();
  await db.classGroup.deleteMany();
  await db.teacher.deleteMany();
  await db.course.deleteMany();
  await db.period.deleteMany();

  console.log("[seed] Criando curso de exemplo...");
  const course = await db.course.create({
    data: { name: "Informatica", code: "INF" },
  });

  console.log("[seed] Criando 3 periodos (6 aulas cada)...");
  const periodMatutino = await db.period.create({
    data: { number: 1, name: "Matutino", lessonsCount: 6 },
  });
  const periodVespertino = await db.period.create({
    data: { number: 2, name: "Vespertino", lessonsCount: 6 },
  });
  await db.period.create({ data: { number: 3, name: "Noturno", lessonsCount: 6 } });

  console.log("[seed] Criando turmas de exemplo vinculadas a periodo...");
  const group1 = await db.classGroup.create({
    data: { name: "INF 1A", courseId: course.id, periodId: periodMatutino.id },
  });
  const group2 = await db.classGroup.create({
    data: { name: "INF 2A", courseId: course.id, periodId: periodVespertino.id },
  });

  console.log("[seed] Criando docentes de exemplo com disponibilidade parcial...");
  const ana = await db.teacher.create({
    data: { name: "Ana Souza", email: "ana.souza@exemplo.local" },
  });
  const bruno = await db.teacher.create({
    data: { name: "Bruno Lima", email: "bruno.lima@exemplo.local" },
  });
  const carla = await db.teacher.create({
    data: { name: "Carla Nunes", email: "carla.nunes@exemplo.local" },
  });

  await db.teacherAvailability.createMany({
    data: availabilityForTeacher(ana.id, [
      { dayOfWeek: 4, lessonNumber: 5 },
      { dayOfWeek: 4, lessonNumber: 6 },
    ]),
  });
  await db.teacherAvailability.createMany({
    data: availabilityForTeacher(bruno.id, [
      { dayOfWeek: 1, lessonNumber: 1 },
      { dayOfWeek: 1, lessonNumber: 2 },
    ]),
  });
  await db.teacherAvailability.createMany({
    data: availabilityForTeacher(carla.id, [
      { dayOfWeek: 5, lessonNumber: 5 },
      { dayOfWeek: 5, lessonNumber: 6 },
    ]),
  });

  console.log("[seed] Criando disciplinas de exemplo vinculadas ao curso...");
  await db.subject.createMany({
    data: [
      { name: "Programacao", code: "PROG", courseId: course.id, weeklyLessons: 5, teacherId: ana.id },
      { name: "Banco de Dados", code: "BD", courseId: course.id, weeklyLessons: 4, teacherId: bruno.id },
      { name: "Redes de Computadores", code: "RED", courseId: course.id, weeklyLessons: 3, teacherId: carla.id },
      { name: "Desenvolvimento Web", code: "WEB", courseId: course.id, weeklyLessons: 4, teacherId: ana.id },
      { name: "Matematica Aplicada", code: "MAT", courseId: course.id, weeklyLessons: 3, teacherId: bruno.id },
      { name: "Ingles Tecnico", code: "ING", courseId: course.id, weeklyLessons: 2, teacherId: carla.id },
    ],
  });

  const counts = {
    cursos: await db.course.count(),
    periodos: await db.period.count(),
    turmas: await db.classGroup.count(),
    disciplinas: await db.subject.count(),
    docentes: await db.teacher.count(),
    disponibilidade: await db.teacherAvailability.count(),
  };

  console.log("[seed] Concluido:", counts);
  console.log(
    `[seed] Turmas criadas: ${group1.name}, ${group2.name} | Periodos: ${periodMatutino.number}, ${periodVespertino.number}, 3`,
  );
  console.log(
    "[seed] ATENCAO: estes sao DADOS DE EXEMPLO. Rode npm run db:seed novamente para limpar e repopular.",
  );
}

main()
  .catch((err) => {
    console.error("[seed] Falhou:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
  });
