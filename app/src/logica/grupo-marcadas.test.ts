import {describe, expect, it} from 'vitest';
import {lerNotificacoes, marcadas, novas} from '../../../ferramentas/grupo-marcadas.mjs';

// Um `dumpsys notification --noredact` inventado, no formato do moto g54 em 09/12: a notificação de um grupo
// (shortcut ...@g.us) e a de uma conversa a dois. O WhatsApp cerca a menção com ⁨ e ⁩.
const item = (n: number, quem: string, texto: string, tempo: number, tipo?: string) =>
  `                  [${n}] Bundle[{extras=Bundle[{}], sender_person=android.app.Person@1, sender=${quem}, ${tipo ? 'uri=content://x/item/1, ' : ''}text=${texto}, time=${tempo}${tipo ? `, type=${tipo}` : ''}}]`;
const notificacao = (conversa: string, itens: string[]) => `    NotificationRecord(0x1: pkg=com.whatsapp.w4b user=UserHandle{0} id=1 tag=abc
 importance=4 key=0|com.whatsapp.w4b|1|abc|10337: Notification(channel=group_chat_defaults_4 shortcut=${conversa} contentView=null)
      notification=
            extras={
                android.title=String (Fulano)
                android.hiddenConversationTitle=String (‎Grupo Teste (12 mensagens))
                android.template=String (android.app.Notification$MessagingStyle)
                android.selfDisplayName=String (Você)
                android.messages=Bundle[] (${itens.length})
${itens.join('\n')}
                android.showWhen=Boolean (true)
            }`;
const MARCA = '@⁨Você⁩';
const dump = (...ns: string[]) => `NOTIFICATION MANAGER\n  Notification List:\n${ns.join('\n')}\n`;

describe('as mensagens do grupo que marcam o celular de teste', () => {
  it('guarda a que marca e deixa a conversa do grupo de fora', () => {
    const lidas = lerNotificacoes(dump(notificacao('123@g.us', [
      item(0, 'Motorista A', 'bom dia, quem vai pro mosqueiro', 1000),
      item(1, 'Motorista B', `${MARCA} o pino da rua c 135 caiu longe`, 2000),
    ])));
    expect(marcadas(lidas, ['Você']).map(m => [m.remetente, m.texto])).toEqual([['Motorista B', `${MARCA} o pino da rua c 135 caiu longe`]]);
  });

  it('o texto com vírgula e quebra de linha vem inteiro', () => {
    const texto = `${MARCA} rua b, 300\nnão é a lanchonete, é a casa do lado`;
    const lidas = lerNotificacoes(dump(notificacao('123@g.us', [item(0, 'Motorista A', texto, 1000), item(1, 'Motorista B', 'ok', 2000)])));
    expect(marcadas(lidas, ['Você'])[0]?.texto).toBe(texto);
  });

  it('foto com legenda que marca entra, com o tipo', () => {
    const lidas = lerNotificacoes(dump(notificacao('123@g.us', [item(0, 'Motorista A', `${MARCA} esse portão`, 1000, 'image/jpeg')])));
    expect(marcadas(lidas, ['Você'])[0]?.tipo).toBe('image/jpeg');
  });

  it('a conversa a dois fica de fora, mesmo marcando', () => {
    const lidas = lerNotificacoes(dump(notificacao('5500000000000@s.whatsapp.net', [item(0, 'Motorista A', `${MARCA} oi`, 1000)])));
    expect(marcadas(lidas, ['Você'])).toEqual([]);
  });

  it('a mesma mensagem lida de novo não entra duas vezes', () => {
    const d = dump(notificacao('123@g.us', [item(0, 'Motorista B', `${MARCA} problema`, 2000)]));
    const primeira = marcadas(lerNotificacoes(d), ['Você']);
    const segunda = marcadas(lerNotificacoes(d), ['Você']);
    expect(novas(primeira.map(m => m.id), segunda)).toEqual([]);
  });
});
