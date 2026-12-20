import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Body, Small } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { time } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import { R, useT } from '@/lib/theme';
import type { Message } from '@/lib/types';

export default function Chat() {
  const { id, contractor } = useLocalSearchParams<{ id: string; contractor: string }>();
  const { profile } = useAuth();
  const t = useT();
  const [msgs, setMsgs] = useState<Message[]>([]);
  const [title, setTitle] = useState('Chat');
  const [text, setText] = useState('');
  const [failed, setFailed] = useState<string | null>(null);
  const list = useRef<FlatList<Message>>(null);

  useEffect(() => {
    (async () => {
      const { data: p } = await supabase.from('projects').select('title, owner:profiles!projects_owner_id_fkey(name)').eq('id', id).single();
      const { data: c } = await supabase.from('profiles').select('company, name').eq('id', contractor).single();
      const isPro = profile!.id === contractor;
      setTitle(isPro ? (p as any)?.owner?.name ?? 'Client' : c?.company || c?.name || 'Contractor');
    })();
    supabase.from('messages').select('*').eq('project_id', id).eq('contractor_id', contractor).order('created_at').limit(500)
      .then(({ data }) => setMsgs((data ?? []) as Message[]));
    const ch = supabase.channel(`chat-${id}-${contractor}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `project_id=eq.${id}` }, (e) => {
        const m = e.new as Message;
        if (m.contractor_id === contractor) setMsgs((o) => (o.some((x) => x.id === m.id) ? o : [...o, m]));
      }).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [id, contractor, profile]);

  const send = async (body = text.trim()) => {
    if (!body) return;
    setText(''); setFailed(null);
    const { data, error } = await supabase.from('messages').insert({ project_id: id, contractor_id: contractor, sender_id: profile!.id, body: body.slice(0, 2000) }).select().single();
    if (error) { setFailed(body); return; }
    setMsgs((o) => (o.some((x) => x.id === data.id) ? o : [...o, data as Message]));
  };

  return (
    <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: t.bg }}>
      <Stack.Screen options={{ title }} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
        <FlatList ref={list} data={msgs} keyExtractor={(m) => m.id} contentContainerStyle={{ padding: 16, gap: 10 }}
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
          ListEmptyComponent={<Body muted style={{ textAlign: 'center', marginTop: 40 }}>No messages yet. Say hello and ask anything about the quote.</Body>}
          renderItem={({ item: m }) => {
            const mine = m.sender_id === profile!.id;
            return (
              <View style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '82%', gap: 4, alignItems: mine ? 'flex-end' : 'flex-start' }}>
                <View style={{ backgroundColor: mine ? t.primary : t.surface, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 10, borderWidth: mine ? 0 : 1, borderColor: t.border }}>
                  <Body style={{ color: mine ? t.onPrimary : t.text }}>{m.body}</Body>
                </View>
                <Small muted>{time(m.created_at)}</Small>
              </View>
            );
          }} />
        {failed ? <Pressable onPress={() => send(failed)} style={{ paddingHorizontal: 16 }}><Small style={{ color: t.error }}>Not sent. Tap to retry.</Small></Pressable> : null}
        <View style={{ flexDirection: 'row', gap: 8, padding: 12, borderTopWidth: 1, borderColor: t.border, backgroundColor: t.surface }}>
          <TextInput value={text} onChangeText={setText} placeholder="Write a message…" placeholderTextColor={t.sub} multiline accessibilityLabel="Message"
            style={{ flex: 1, minHeight: 48, maxHeight: 120, borderRadius: R.field, backgroundColor: t.bg, color: t.text, paddingHorizontal: 14, paddingTop: 13, fontSize: 16 }} />
          <Pressable onPress={() => send()} accessibilityRole="button" accessibilityLabel="Send" style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: t.accent, alignItems: 'center', justifyContent: 'center' }}>
            <Body style={{ color: t.onAccent, fontWeight: '700' }}>↑</Body>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
