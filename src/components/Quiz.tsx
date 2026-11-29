import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import type { QuizQuestion } from '../ai/prompts';
import { colors, styles } from './ui';

export function Quiz({
  questions,
  onAnswer,
}: {
  questions: QuizQuestion[];
  onAnswer: (index: number, chosen: number, correct: boolean) => void;
}) {
  const [chosen, setChosen] = useState<Record<number, number>>({});

  return (
    <View style={{ gap: 16 }}>
      {questions.map((q, qi) => {
        const pick = chosen[qi];
        const answered = pick !== undefined;
        return (
          <View key={qi} style={{ gap: 6 }}>
            <Text style={[styles.body, { fontWeight: '600' }]}>
              {qi + 1}. {q.question}
            </Text>
            {q.options.map((opt, oi) => {
              const isAnswer = oi === q.answerIndex;
              const isPick = oi === pick;
              const bg = !answered ? '#FFFFFF' : isAnswer ? colors.okBg : isPick ? '#FDECEA' : '#FFFFFF';
              const border = !answered ? colors.border : isAnswer ? colors.ok : isPick ? colors.danger : colors.border;
              return (
                <Pressable
                  key={oi}
                  disabled={answered}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isPick, disabled: answered }}
                  onPress={() => {
                    setChosen((c) => ({ ...c, [qi]: oi }));
                    onAnswer(qi, oi, oi === q.answerIndex);
                  }}
                  style={{ borderWidth: 1, borderColor: border, backgroundColor: bg, borderRadius: 8, padding: 10 }}
                >
                  <Text style={styles.body}>{opt}</Text>
                </Pressable>
              );
            })}
            {answered && (
              <Text style={[styles.muted, { color: pick === q.answerIndex ? colors.ok : colors.danger }]}>
                {pick === q.answerIndex ? 'Correct. ' : 'Not quite. '}
                {q.explanation}
              </Text>
            )}
          </View>
        );
      })}
    </View>
  );
}
