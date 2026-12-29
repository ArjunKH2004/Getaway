import * as Clipboard from 'expo-clipboard';
import { Copy } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { formatMoney, paiseToDecimalString, type Payment } from '../../lib/money';
import { buildUpiUri, isValidVpa, settlementNote } from '../../lib/upi';
import { Button, Card, Row, Sheet, Text, space, useIsOnline } from '../../ui';
import { cancelSettlement, markPaid, startSettlement } from './api';

type Step = 'choose' | 'qr' | 'confirm' | 'done';

/**
 * Pay a friend: opens the payer's own UPI app with a prefilled intent (Android), or shows a QR /
 * copyable UPI ID (iOS, web, or when no UPI app answers). Getaway never moves money.
 */
export function SettleSheet({
  payment,
  tripId,
  tripName,
  userId,
  payeeName,
  payeeVpa,
  onClose,
}: {
  payment: Payment;
  tripId: string;
  tripName: string;
  userId: string;
  payeeName: string;
  payeeVpa: string | null;
  onClose: () => void;
}) {
  const online = useIsOnline();
  const [step, setStep] = useState<Step>('choose');
  const [settlementId, setSettlementId] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const amount = formatMoney(payment.amount_paise, payment.currency, { alwaysDecimals: true });
  const canUpi = payment.currency === 'INR' && !!payeeVpa && isValidVpa(payeeVpa);
  const uri = canUpi ? buildUpiUri({ vpa: payeeVpa!, name: payeeName, amountPaise: payment.amount_paise, note: settlementNote(tripName) }) : null;

  const begin = async () => {
    const id = await startSettlement({ tripId, from: userId, to: payment.to, amountPaise: payment.amount_paise, currency: payment.currency, method: 'upi', createdBy: userId });
    setSettlementId(id);
    return id;
  };

  const payWithUpi = async () => {
    await begin();
    if (Platform.OS === 'android' && uri) {
      try {
        await Linking.openURL(uri);
        setStep('confirm');
        return;
      } catch {
        /* no UPI app answered: fall through to QR */
      }
    }
    setStep('qr');
  };

  const cash = async () => {
    await startSettlement({ tripId, from: userId, to: payment.to, amountPaise: payment.amount_paise, currency: payment.currency, method: 'cash', createdBy: userId });
    setStep('done');
  };

  const copy = async (label: string, value: string) => {
    await Clipboard.setStringAsync(value);
    setCopied(label);
  };

  return (
    <Sheet visible onClose={onClose} title={step === 'confirm' ? 'Did the payment go through?' : `Pay ${payeeName}`}>
      {step === 'choose' ? (
        <>
          <Text variant="amount">{amount}</Text>
          <Text tone="muted">to {payeeName}{payeeVpa ? ` · ${payeeVpa}` : ''}</Text>
          {canUpi ? (
            <>
              {!online ? <Text variant="caption" tone="muted">You’re offline. Your UPI app needs a connection to pay.</Text> : null}
              <Button title={Platform.OS === 'android' ? 'Pay with UPI' : 'Pay with a UPI app'} onPress={payWithUpi} />
              <Text variant="caption" tone="muted">This opens your own UPI app. Getaway never handles the money.</Text>
            </>
          ) : (
            <Card tone="blue">
              <Text>
                {payment.currency !== 'INR'
                  ? 'UPI works for INR only. Settle this one another way and record it here.'
                  : `${payeeName} hasn’t added a UPI ID yet. Ask them to add it in Profile, or settle another way.`}
              </Text>
            </Card>
          )}
          <Button title="I paid in cash or another way" variant="secondary" onPress={cash} />
        </>
      ) : null}

      {step === 'qr' && uri ? (
        <>
          <Text tone="muted">Scan with any UPI app, or copy the details.</Text>
          <View style={{ alignItems: 'center', padding: space.lg, backgroundColor: '#FFFFFF', borderRadius: 12 }} accessibilityLabel={`UPI QR code to pay ${amount} to ${payeeName}`}>
            <QRCode value={uri} size={220} />
          </View>
          <Row>
            <Button title={copied === 'vpa' ? 'Copied' : 'Copy UPI ID'} icon={Copy} size="small" variant="secondary" fullWidth={false} onPress={() => copy('vpa', payeeVpa!)} />
            <Button title={copied === 'amt' ? 'Copied' : 'Copy amount'} icon={Copy} size="small" variant="secondary" fullWidth={false} onPress={() => copy('amt', paiseToDecimalString(payment.amount_paise))} />
          </Row>
          {Platform.OS === 'ios' ? (
            <Button title="Try opening a UPI app" variant="ghost" onPress={() => Linking.openURL(uri).catch(() => undefined)} />
          ) : null}
          <Button title="I’ve paid" onPress={() => setStep('confirm')} />
        </>
      ) : null}

      {step === 'confirm' ? (
        <>
          <Text tone="muted">{amount} to {payeeName}</Text>
          <Button title="Yes, it went through" onPress={async () => { if (settlementId) await markPaid(settlementId); setStep('done'); }} />
          <Button title="No, it didn’t" variant="secondary" onPress={async () => { if (settlementId) await cancelSettlement(settlementId); onClose(); }} />
          <Button title="Not sure yet" variant="ghost" onPress={onClose} />
          <Text variant="caption" tone="muted">“Not sure” keeps it open so you can check your UPI app and answer later.</Text>
        </>
      ) : null}

      {step === 'done' ? (
        <>
          <Text variant="heading">Recorded</Text>
          <Text tone="muted">We’ll ask {payeeName} to confirm they received it.</Text>
          <Button title="Done" onPress={onClose} />
        </>
      ) : null}
    </Sheet>
  );
}
