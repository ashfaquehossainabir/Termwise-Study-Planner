// Works out where a subject stands, and the average still needed to reach the target.
export function gradeStatus(subject, exams) {
  const graded = exams.filter((exam) => exam.subject === subject.id && exam.score !== null && exam.weight > 0);
  const weight = graded.reduce((sum, exam) => sum + exam.weight, 0);
  const points = graded.reduce((sum, exam) => sum + exam.score * exam.weight, 0);
  const current = weight ? points / weight : null;
  const target = subject.targetGrade;
  const left = 100 - weight;

  let message = 'Set a target grade to see what you need.';
  let tone = 'muted';
  if (weight > 100) {
    message = `Weights add up to ${weight}%. Check them so they total 100%.`;
    tone = 'warn';
  } else if (target !== null) {
    const needed = left > 0 ? (target * 100 - points) / left : null;
    if (!weight) message = `Aiming for ${target}%. Add a score to track it.`;
    else if (needed === null) {
      message = current >= target ? 'Target reached.' : `Finished ${(target - current).toFixed(1)} points below target.`;
      tone = current >= target ? 'good' : 'warn';
    } else if (needed <= 0) {
      message = `${target}% is already secured.`;
      tone = 'good';
    } else if (needed > 100) {
      message = `${target}% is out of reach. The best possible is ${((points + left * 100) / 100).toFixed(1)}%.`;
      tone = 'warn';
    } else {
      message = `Average ${Math.ceil(needed)}% on the remaining ${left}% to reach ${target}%.`;
    }
  }
  return { current, weight, message, tone };
}
