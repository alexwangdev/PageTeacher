// Review: retest only the questions you got wrong (correct -> leaves the mistake book), and
// flip through flashcards built from your saved key points and slides. No new AI calls.
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Quiz } from '../src/components/Quiz';
import { Button, Busy, Card, colors, Notice, styles } from '../src/components/ui';
import { addMistake, removeMistake, watchMistakes, watchShelf, watchTopics, type MistakeRecord, type PageRecord, type TopicRecord } from '../src/data';
import { buildFlashcards } from '../src/features/review';

type Tab = 'mistakes' | 'cards';

export default function ReviewScreen() {
  const [tab, setTab] = useState<Tab>('mistakes');
  const [mistakes, setMistakes] = useState<MistakeRecord[] | null>(null);
  const [pages, setPages] = useState<PageRecord[]>([]);
  const [topics, setTopics] = useState<TopicRecord[]>([]);

  useEffect(() => watchMistakes(setMistakes), []);
  useEffect(() => watchShelf(setPages), []);
  useEffect(() => watchTopics(setTopics), []);
  const cards = useMemo(() => buildFlashcards(pages, topics), [pages, topics]);

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <View style={tabs} accessibilityRole="tablist">
        {(['mistakes', 'cards'] as const).map((t) => (
          <Pressable key={t} onPress={() => setTab(t)} accessibilityRole="tab" accessibilityState={{ selected: tab === t }} style={[tabItem, tab === t && tabOn]}>
            <Text style={{ fontWeight: '600', color: tab === t ? colors.text : colors.muted }}>
              {t === 'mistakes' ? `Mistakes (${mistakes?.length ?? 0})` : `Flashcards (${cards.length})`}
            </Text>
          </Pressable>
        ))}
      </View>
      {tab === 'mistakes' ? <MistakeReview mistakes={mistakes} /> : <Flashcards cards={cards} />}
    </ScrollView>
  );
}

function MistakeReview({ mistakes }: { mistakes: MistakeRecord[] | null }) {
  // A round is a fixed snapshot, so removing a mastered question doesn't shift the list mid-round.
  const [round, setRound] = useState<MistakeRecord[] | null>(null);
  const [fixed, setFixed] = useState(0);

  if (mistakes === null) return <Busy label="Loading…" />;
  if (!round) {
    return (
      <Card title="Mistake book">
        {mistakes.length === 0 ? (
          <Text style={styles.body}>No mistakes yet. Wrong quiz answers from pages, lessons and topics land here automatically.</Text>
        ) : (
          <>
            <Text style={styles.body}>
              {mistakes.length} question{mistakes.length > 1 ? 's' : ''} to retest. Answer one correctly and it leaves the book.
            </Text>
            {mistakes.slice(0, 8).map((m) => (
              <Text key={m.id} style={styles.muted} numberOfLines={1}>
                • {m.question.question} — {m.sourceTitle}
                {m.wrongCount > 1 ? ` (missed ${m.wrongCount}×)` : ''}
              </Text>
            ))}
            <Button
              label="Retest my mistakes"
              onPress={() => {
                setFixed(0);
                setRound(mistakes);
              }}
            />
          </>
        )}
      </Card>
    );
  }
  return (
    <Card title={`Retest · ${round.length} question${round.length > 1 ? 's' : ''}`}>
      <Quiz
        questions={round.map((m) => m.question)}
        onAnswer={(qi, _c, correct) => {
          const m = round[qi];
          if (correct) {
            removeMistake(m.id);
            setFixed((n) => n + 1);
          } else {
            addMistake({ sourceKind: m.sourceKind, sourceId: m.sourceId, sourceTitle: m.sourceTitle, question: m.question });
          }
        }}
      />
      {fixed > 0 && <Notice tone="ok">{`${fixed} cleared from your mistake book.`}</Notice>}
      <Button label="Done" variant="secondary" onPress={() => setRound(null)} />
    </Card>
  );
}

function Flashcards({ cards }: { cards: ReturnType<typeof buildFlashcards> }) {
  const [order, setOrder] = useState<number[] | null>(null);
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const deck = order ? order.map((k) => cards[k]).filter(Boolean) : cards;
  const card = deck[Math.min(i, deck.length - 1)];

  if (!cards.length) {
    return (
      <Card title="Flashcards">
        <Text style={styles.body}>Open a page (or try the sample page) and its key points become flashcards. Topic explainer slides do too.</Text>
      </Card>
    );
  }
  const go = (d: number) => {
    setFlipped(false);
    setI((n) => (n + d + deck.length) % deck.length);
  };
  return (
    <Card title={`Card ${Math.min(i, deck.length - 1) + 1} of ${deck.length}`}>
      <Pressable
        onPress={() => setFlipped((f) => !f)}
        accessibilityRole="button"
        accessibilityLabel={flipped ? 'Show the question side' : 'Show the answer side'}
        style={{ minHeight: 180, borderRadius: 12, padding: 20, justifyContent: 'center', backgroundColor: flipped ? '#16213A' : '#FFFFFF', borderWidth: 1, borderColor: flipped ? '#16213A' : colors.border }}
      >
        <Text style={{ fontSize: flipped ? 16 : 20, lineHeight: flipped ? 24 : 28, fontWeight: flipped ? '400' : '700', color: flipped ? '#E8EDF5' : colors.text, textAlign: 'center' }}>
          {flipped ? card.back : card.front}
        </Text>
        <Text style={{ marginTop: 12, fontSize: 12, color: flipped ? '#9FB3D9' : colors.muted, textAlign: 'center' }}>
          {flipped ? card.from : 'Tap to flip'}
        </Text>
      </Pressable>
      <View style={styles.row}>
        <Button label="◀ Prev" variant="secondary" onPress={() => go(-1)} />
        <Button label="Next ▶" onPress={() => go(1)} />
        <Button
          label="Shuffle"
          variant="secondary"
          onPress={() => {
            const idx = cards.map((_, k) => k);
            for (let k = idx.length - 1; k > 0; k--) {
              const j = Math.floor(Math.random() * (k + 1));
              [idx[k], idx[j]] = [idx[j], idx[k]];
            }
            setOrder(idx);
            setI(0);
            setFlipped(false);
          }}
        />
      </View>
    </Card>
  );
}

const tabs = { flexDirection: 'row', backgroundColor: '#EEF0F3', borderRadius: 10, padding: 4, alignSelf: 'flex-start' } as const;
const tabItem = { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8 } as const;
const tabOn = { backgroundColor: '#FFFFFF' } as const;
