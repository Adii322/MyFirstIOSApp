import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';

// DompetKu: pencatatan keuangan pribadi dengan penyimpanan lokal di perangkat.
// Catatan: AsyncStorage tidak terenkripsi. Jangan simpan PIN, password, atau data rahasia bank.

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

type TabKey = 'home' | 'transactions' | 'budgets' | 'wallets' | 'debts';
type TransactionType = 'income' | 'expense' | 'transfer';
type WalletType = 'Tunai' | 'Bank' | 'E-Wallet' | 'Tabungan' | 'Investasi' | 'Lainnya';
type DebtType = 'payable' | 'receivable';
type ModalKind = 'transaction' | 'wallet' | 'budget' | 'debt' | 'repayment' | null;

type Wallet = {
  id: string;
  name: string;
  type: WalletType;
  balance: number;
  icon: string;
  color: string;
};

type Budget = {
  id: string;
  category: string;
  icon: string;
  color: string;
  monthlyLimit: number;
};

type Transaction = {
  id: string;
  type: TransactionType;
  amount: number;
  category: string;
  note: string;
  date: string;
  walletId: string;
  toWalletId?: string;
};

type Debt = {
  id: string;
  person: string;
  type: DebtType;
  amount: number;
  remaining: number;
  dueDate: string;
  note: string;
  reminder: boolean;
  notificationIds: string[];
  createdAt: string;
};

type AppData = {
  wallets: Wallet[];
  budgets: Budget[];
  transactions: Transaction[];
  debts: Debt[];
};

type FormState = Record<string, string | boolean>;

const STORAGE_KEY = '@dompetku/data-v1';
const BLUE = '#3B8EF3';
const DARK = '#172B4D';
const MUTED = '#8495AD';
const BG = '#F3F8FF';
const PALE = '#EAF4FF';
const GREEN = '#16A477';
const RED = '#E66B76';

const DEFAULT_CATEGORIES = [
  { name: 'Makanan', icon: '🍜', color: '#FFB86B' },
  { name: 'Transportasi', icon: '🚗', color: '#78B8F8' },
  { name: 'Belanja', icon: '🛍️', color: '#C5A4F5' },
  { name: 'Tagihan', icon: '🧾', color: '#71C9BD' },
  { name: 'Kesehatan', icon: '💊', color: '#F28E9B' },
  { name: 'Hiburan', icon: '🎬', color: '#9CAFF4' },
  { name: 'Pendidikan', icon: '📚', color: '#E8B66D' },
  { name: 'Rumah', icon: '🏠', color: '#78C6A8' },
  { name: 'Kebutuhan', icon: '🛒', color: '#82B7D8' },
  { name: 'Lainnya', icon: '💳', color: '#AAB7CA' },
];
const INCOME_CATEGORIES = [
  { name: 'Gaji', icon: '💼' },
  { name: 'Bisnis', icon: '📈' },
  { name: 'Bonus', icon: '🎁' },
  { name: 'Hadiah', icon: '🎉' },
  { name: 'Investasi', icon: '💹' },
  { name: 'Lainnya', icon: '💰' },
];
const WALLET_TYPES: WalletType[] = ['Tunai', 'Bank', 'E-Wallet', 'Tabungan', 'Investasi', 'Lainnya'];
const WALLET_ICONS: Record<WalletType, string> = {
  Tunai: '💵', Bank: '🏦', 'E-Wallet': '📱', Tabungan: '🐷', Investasi: '📊', Lainnya: '💼',
};
const PALETTE = ['#3B8EF3', '#35B8AE', '#9A83E8', '#F0A75D', '#E8798C', '#5DAD82'];

const initialData: AppData = {
  wallets: [
    { id: 'wallet-cash', name: 'Tunai', type: 'Tunai', balance: 0, icon: '💵', color: '#3B8EF3' },
  ],
  budgets: [],
  transactions: [],
  debts: [],
};

const money = (value: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency', currency: 'IDR', maximumFractionDigits: 0,
  }).format(Number.isFinite(value) ? value : 0);

const numberValue = (value: string | number | boolean | undefined) => {
  const parsed = Number(String(value ?? '').replace(/[^0-9]/g, ''));
  return Number.isFinite(parsed) ? parsed : 0;
};

const makeId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const dateISO = (date = new Date()) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};
const addDays = (date: Date, days: number) => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};
const formatDate = (value: string) => {
  if (!value) return '-';
  const parts = value.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return value;
  return new Date(parts[0], parts[1] - 1, parts[2]).toLocaleDateString('id-ID', {
    day: '2-digit', month: 'short', year: 'numeric',
  });
};
const monthTitle = (date = new Date()) => date.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
const isSameMonth = (iso: string, date = new Date()) => {
  const parsed = new Date(`${iso}T12:00:00`);
  return parsed.getFullYear() === date.getFullYear() && parsed.getMonth() === date.getMonth();
};
const daysInMonth = (date = new Date()) => new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
const daysRemaining = (date = new Date()) => Math.max(1, daysInMonth(date) - date.getDate() + 1);
const categoryMeta = (name: string, budgets: Budget[]) =>
  budgets.find((item) => item.category.toLowerCase() === name.toLowerCase()) ||
  DEFAULT_CATEGORIES.find((item) => item.name.toLowerCase() === name.toLowerCase()) ||
  { name, icon: '💳', color: '#AAB7CA' };

function Button({ label, onPress, kind = 'primary', compact = false, disabled = false }: {
  label: string; onPress: () => void; kind?: 'primary' | 'secondary' | 'ghost' | 'danger'; compact?: boolean; disabled?: boolean;
}) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={[
      styles.button,
      compact && styles.buttonCompact,
      kind === 'primary' && styles.buttonPrimary,
      kind === 'secondary' && styles.buttonSecondary,
      kind === 'ghost' && styles.buttonGhost,
      kind === 'danger' && styles.buttonDanger,
      disabled && { opacity: 0.45 },
    ]}>
      <Text style={[
        styles.buttonText,
        kind === 'secondary' && { color: BLUE },
        kind === 'ghost' && { color: BLUE },
        kind === 'danger' && { color: RED },
      ]}>{label}</Text>
    </Pressable>
  );
}

function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.sectionTitleRow}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {action && onAction ? <Pressable onPress={onAction}><Text style={styles.linkText}>{action}</Text></Pressable> : null}
    </View>
  );
}

function Field({ label, value, onChange, placeholder, keyboardType = 'default', multiline = false, helper }: {
  label: string; value: string; onChange: (value: string) => void; placeholder?: string;
  keyboardType?: 'default' | 'numeric' | 'decimal-pad'; multiline?: boolean; helper?: string;
}) {
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder || label}
        placeholderTextColor="#A7B5C8"
        keyboardType={keyboardType}
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
        style={[styles.input, multiline && styles.inputMultiline]}
      />
      {helper ? <Text style={styles.helperText}>{helper}</Text> : null}
    </View>
  );
}

function ChoiceChips({ options, selected, onSelect }: {
  options: { label: string; value: string; icon?: string }[]; selected: string; onSelect: (value: string) => void;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
      {options.map((option) => {
        const active = selected === option.value;
        return (
          <Pressable key={option.value} onPress={() => onSelect(option.value)} style={[styles.choiceChip, active && styles.choiceChipActive]}>
            {option.icon ? <Text style={styles.choiceChipIcon}>{option.icon}</Text> : null}
            <Text style={[styles.choiceChipText, active && styles.choiceChipTextActive]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

function ProgressBar({ value, color = BLUE }: { value: number; color?: string }) {
  const safe = Math.max(0, Math.min(100, value));
  return (
    <View style={styles.progressTrack}>
      <View style={[styles.progressFill, { width: `${safe}%`, backgroundColor: color }]} />
    </View>
  );
}

function EmptyState({ icon, title, subtitle, button, onPress }: {
  icon: string; title: string; subtitle: string; button?: string; onPress?: () => void;
}) {
  return (
    <View style={styles.emptyState}>
      <View style={styles.emptyIcon}><Text style={{ fontSize: 27 }}>{icon}</Text></View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptySubtitle}>{subtitle}</Text>
      {button && onPress ? <View style={{ marginTop: 14 }}><Button label={button} onPress={onPress} compact /></View> : null}
    </View>
  );
}

function TransactionRow({ transaction, walletName, budgets, onDelete }: {
  transaction: Transaction; walletName: string; budgets: Budget[]; onDelete: () => void;
}) {
  const meta = categoryMeta(transaction.category, budgets);
  const positive = transaction.type === 'income';
  const transfer = transaction.type === 'transfer';
  return (
    <View style={styles.transactionRow}>
      <View style={[styles.transactionIcon, { backgroundColor: `${meta.color}22` }]}>
        <Text style={{ fontSize: 20 }}>{transfer ? '🔁' : meta.icon}</Text>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.transactionName} numberOfLines={1}>{transaction.category}</Text>
        <Text style={styles.transactionSub} numberOfLines={1}>
          {walletName} · {formatDate(transaction.date)}{transaction.note ? ` · ${transaction.note}` : ''}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={[styles.transactionAmount, { color: positive ? GREEN : transfer ? BLUE : DARK }]}>
          {positive ? '+' : transfer ? '↔ ' : '-'}{money(transaction.amount).replace('Rp', 'Rp ')}
        </Text>
        <Pressable onPress={onDelete} hitSlop={8}><Text style={styles.deleteLink}>Hapus</Text></Pressable>
      </View>
    </View>
  );
}

export default function App() {
  const [data, setData] = useState<AppData>(initialData);
  const [hydrated, setHydrated] = useState(false);
  const [tab, setTab] = useState<TabKey>('home');
  const [modal, setModal] = useState<ModalKind>(null);
  const [form, setForm] = useState<FormState>({});
  const [transactionFilter, setTransactionFilter] = useState<'all' | TransactionType>('all');
  const [showAllTransactions, setShowAllTransactions] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as AppData;
          setData({
            wallets: Array.isArray(parsed.wallets) ? parsed.wallets : initialData.wallets,
            budgets: Array.isArray(parsed.budgets) ? parsed.budgets : [],
            transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
            debts: Array.isArray(parsed.debts) ? parsed.debts : [],
          });
        }
      } catch (error) {
        console.warn('Gagal membaca penyimpanan lokal:', error);
      } finally {
        setHydrated(true);
      }
    })();
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data)).catch((error) => {
      console.warn('Gagal menyimpan data:', error);
      Alert.alert('Penyimpanan gagal', 'Data belum berhasil disimpan di perangkat. Periksa ruang penyimpanan iPhone.');
    });
  }, [data, hydrated]);

  const update = (updater: (previous: AppData) => AppData) => setData((previous) => updater(previous));
  const setF = (key: string, value: string | boolean) => setForm((previous) => ({ ...previous, [key]: value }));
  const open = (kind: Exclude<ModalKind, null>, values: FormState = {}) => {
    setForm(values);
    setModal(kind);
  };
  const close = () => setModal(null);

  const walletTotal = useMemo(() => data.wallets.reduce((sum, wallet) => sum + wallet.balance, 0), [data.wallets]);
  const monthTransactions = useMemo(() => data.transactions.filter((item) => isSameMonth(item.date)), [data.transactions]);
  const monthIncome = useMemo(() => monthTransactions.filter((item) => item.type === 'income').reduce((sum, item) => sum + item.amount, 0), [monthTransactions]);
  const monthExpense = useMemo(() => monthTransactions.filter((item) => item.type === 'expense').reduce((sum, item) => sum + item.amount, 0), [monthTransactions]);
  const openDebts = useMemo(() => data.debts.filter((item) => item.remaining > 0), [data.debts]);
  const payableTotal = openDebts.filter((item) => item.type === 'payable').reduce((sum, item) => sum + item.remaining, 0);
  const receivableTotal = openDebts.filter((item) => item.type === 'receivable').reduce((sum, item) => sum + item.remaining, 0);

  const walletById = (id: string) => data.wallets.find((wallet) => wallet.id === id);
  const getSpent = (category: string) => monthTransactions
    .filter((item) => item.type === 'expense' && item.category.toLowerCase() === category.toLowerCase())
    .reduce((sum, item) => sum + item.amount, 0);
  const getPurchaseCount = (category: string) => monthTransactions
    .filter((item) => item.type === 'expense' && item.category.toLowerCase() === category.toLowerCase()).length;
  const expenseCategories = useMemo(() => {
    const merged = [...DEFAULT_CATEGORIES];
    data.budgets.forEach((budget) => {
      if (!merged.some((item) => item.name.toLowerCase() === budget.category.toLowerCase())) {
        merged.push({ name: budget.category, icon: budget.icon, color: budget.color });
      }
    });
    return merged;
  }, [data.budgets]);

  const scheduleDebtNotifications = async (person: string, amount: number, dueDate: string, type: DebtType) => {
    const date = new Date(`${dueDate}T09:00:00`);
    if (Number.isNaN(date.getTime())) return [] as string[];
    try {
      const current = await Notifications.getPermissionsAsync();
      const permission = current.granted ? current : await Notifications.requestPermissionsAsync();
      if (!permission.granted) return [] as string[];
      const identifiers: string[] = [];
      const label = type === 'payable' ? 'Utang' : 'Piutang';
      const dayBefore = new Date(date.getTime() - 24 * 60 * 60 * 1000);
      if (dayBefore.getTime() > Date.now()) {
        const id = await Notifications.scheduleNotificationAsync({
          content: { title: `Pengingat ${label} besok`, body: `${person}: ${money(amount)} jatuh tempo besok.` },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: dayBefore },
        });
        identifiers.push(id);
      }
      if (date.getTime() > Date.now()) {
        const id = await Notifications.scheduleNotificationAsync({
          content: { title: `${label} jatuh tempo hari ini`, body: `${person}: ${money(amount)} perlu ditindaklanjuti hari ini.` },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
        });
        identifiers.push(id);
      }
      return identifiers;
    } catch (error) {
      console.warn('Tidak dapat menjadwalkan pengingat:', error);
      return [] as string[];
    }
  };

  const cancelNotifications = async (ids: string[]) => {
    await Promise.all(ids.map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined)));
  };

  const saveTransaction = () => {
    const type = String(form.type || 'expense') as TransactionType;
    const amount = numberValue(form.amount);
    const walletId = String(form.walletId || data.wallets[0]?.id || '');
    const toWalletId = String(form.toWalletId || '');
    const date = String(form.date || dateISO());
    const note = String(form.note || '').trim();
    const category = type === 'income'
      ? String(form.category || 'Lainnya')
      : type === 'transfer' ? 'Transfer' : String(form.category || 'Makanan');
    if (amount <= 0) return Alert.alert('Nominal belum valid', 'Masukkan nominal lebih besar dari Rp0.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return Alert.alert('Tanggal tidak valid', 'Gunakan format YYYY-MM-DD, contoh 2026-12-04.');
    const wallet = walletById(walletId);
    if (!wallet) return Alert.alert('Dompet belum tersedia', 'Tambahkan dompet terlebih dahulu.');
    if (type === 'expense' && wallet.balance < amount) return Alert.alert('Saldo tidak cukup', `Saldo ${wallet.name} hanya ${money(wallet.balance)}.`);
    if (type === 'transfer') {
      const target = walletById(toWalletId);
      if (!target) return Alert.alert('Dompet tujuan belum dipilih', 'Pilih dompet tujuan transfer.');
      if (toWalletId === walletId) return Alert.alert('Transfer tidak valid', 'Dompet asal dan tujuan harus berbeda.');
      if (wallet.balance < amount) return Alert.alert('Saldo tidak cukup', `Saldo ${wallet.name} hanya ${money(wallet.balance)}.`);
    }
    const tx: Transaction = { id: makeId(), type, amount, category, note, date, walletId, ...(type === 'transfer' ? { toWalletId } : {}) };
    update((previous) => ({
      ...previous,
      wallets: previous.wallets.map((item) => {
        if (item.id === walletId) return { ...item, balance: item.balance + (type === 'income' ? amount : -amount) };
        if (type === 'transfer' && item.id === toWalletId) return { ...item, balance: item.balance + amount };
        return item;
      }),
      transactions: [tx, ...previous.transactions],
    }));
    close();
  };

  const deleteTransaction = (tx: Transaction) => {
    Alert.alert('Hapus transaksi?', 'Saldo dompet akan dikoreksi kembali sesuai transaksi ini.', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus', style: 'destructive', onPress: () => update((previous) => ({
        ...previous,
        wallets: previous.wallets.map((wallet) => {
          if (wallet.id === tx.walletId) return { ...wallet, balance: wallet.balance + (tx.type === 'income' ? -tx.amount : tx.amount) };
          if (tx.type === 'transfer' && wallet.id === tx.toWalletId) return { ...wallet, balance: wallet.balance - tx.amount };
          return wallet;
        }),
        transactions: previous.transactions.filter((item) => item.id !== tx.id),
      })) },
    ]);
  };

  const saveWallet = () => {
    const name = String(form.name || '').trim();
    const type = String(form.walletType || 'Bank') as WalletType;
    const icon = WALLET_ICONS[type];
    const color = String(form.color || BLUE);
    const editId = String(form.editId || '');
    if (!name) return Alert.alert('Nama dompet kosong', 'Masukkan nama sumber uang, misalnya BCA, Cash, atau DANA.');
    if (editId) {
      update((previous) => ({ ...previous, wallets: previous.wallets.map((wallet) => wallet.id === editId ? { ...wallet, name, type, icon, color } : wallet) }));
    } else {
      const balance = numberValue(form.balance);
      const wallet: Wallet = { id: makeId(), name, type, balance, icon, color };
      update((previous) => ({ ...previous, wallets: [...previous.wallets, wallet] }));
    }
    close();
  };

  const deleteWallet = (wallet: Wallet) => {
    const used = data.transactions.some((tx) => tx.walletId === wallet.id || tx.toWalletId === wallet.id);
    if (used || wallet.balance !== 0) {
      return Alert.alert('Dompet tidak bisa dihapus', 'Dompet ini masih memiliki saldo atau riwayat transaksi. Kosongkan saldonya dan pastikan tidak ada transaksi yang terhubung.');
    }
    Alert.alert('Hapus dompet?', `Dompet ${wallet.name} akan dihapus.`, [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus', style: 'destructive', onPress: () => update((previous) => ({ ...previous, wallets: previous.wallets.filter((item) => item.id !== wallet.id) })) },
    ]);
  };

  const saveBudget = () => {
    const category = String(form.category || '').trim();
    const monthlyLimit = numberValue(form.monthlyLimit);
    if (!category) return Alert.alert('Nama kategori kosong', 'Isi nama kategori pengeluaran, misalnya Makanan.');
    if (monthlyLimit <= 0) return Alert.alert('Budget belum valid', 'Masukkan budget bulanan lebih besar dari Rp0.');
    const existing = data.budgets.find((item) => item.category.toLowerCase() === category.toLowerCase());
    const meta = categoryMeta(category, data.budgets);
    if (existing) {
      update((previous) => ({ ...previous, budgets: previous.budgets.map((item) => item.id === existing.id ? { ...item, monthlyLimit } : item) }));
    } else {
      const budget: Budget = { id: makeId(), category, icon: meta.icon, color: meta.color, monthlyLimit };
      update((previous) => ({ ...previous, budgets: [...previous.budgets, budget] }));
    }
    close();
  };

  const deleteBudget = (budget: Budget) => Alert.alert('Hapus anggaran?', `Anggaran ${budget.category} akan dihapus. Riwayat transaksi tidak ikut dihapus.`, [
    { text: 'Batal', style: 'cancel' },
    { text: 'Hapus', style: 'destructive', onPress: () => update((previous) => ({ ...previous, budgets: previous.budgets.filter((item) => item.id !== budget.id) })) },
  ]);

  const saveDebt = async () => {
    const person = String(form.person || '').trim();
    const type = String(form.debtType || 'payable') as DebtType;
    const amount = numberValue(form.amount);
    const dueDate = String(form.dueDate || '');
    const note = String(form.note || '').trim();
    const reminder = Boolean(form.reminder);
    if (!person) return Alert.alert('Nama belum diisi', 'Masukkan nama orang atau pihak terkait.');
    if (amount <= 0) return Alert.alert('Nominal belum valid', 'Masukkan nominal lebih besar dari Rp0.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate) || Number.isNaN(new Date(`${dueDate}T12:00:00`).getTime())) {
      return Alert.alert('Tanggal tidak valid', 'Gunakan format YYYY-MM-DD, contoh 2026-12-10.');
    }
    const notificationIds = reminder ? await scheduleDebtNotifications(person, amount, dueDate, type) : [];
    const debt: Debt = { id: makeId(), person, type, amount, remaining: amount, dueDate, note, reminder, notificationIds, createdAt: dateISO() };
    update((previous) => ({ ...previous, debts: [debt, ...previous.debts] }));
    if (reminder && notificationIds.length === 0) {
      Alert.alert('Catatan utang disimpan', 'Pengingat dalam aplikasi tetap tersedia, tetapi notifikasi belum dijadwalkan. Pastikan izin notifikasi DompetKu diaktifkan pada Settings iPhone.');
    }
    close();
  };

  const saveRepayment = (debt: Debt) => {
    const amount = numberValue(form.amount);
    const walletId = String(form.walletId || data.wallets[0]?.id || '');
    const wallet = walletById(walletId);
    if (amount <= 0) return Alert.alert('Nominal belum valid', 'Masukkan nominal pembayaran atau penerimaan.');
    if (amount > debt.remaining) return Alert.alert('Nominal melebihi sisa', `Sisa kewajiban hanya ${money(debt.remaining)}.`);
    if (!wallet) return Alert.alert('Dompet belum tersedia', 'Tambahkan dompet terlebih dahulu.');
    if (debt.type === 'payable' && wallet.balance < amount) return Alert.alert('Saldo tidak cukup', `Saldo ${wallet.name} hanya ${money(wallet.balance)}.`);
    const tx: Transaction = {
      id: makeId(), type: debt.type === 'payable' ? 'expense' : 'income', amount,
      category: debt.type === 'payable' ? 'Pembayaran Utang' : 'Penerimaan Piutang',
      note: `${debt.type === 'payable' ? 'Bayar utang' : 'Terima piutang'}: ${debt.person}`,
      date: dateISO(), walletId,
    };
    const remaining = debt.remaining - amount;
    const complete = remaining <= 0;
    if (complete) cancelNotifications(debt.notificationIds);
    update((previous) => ({
      ...previous,
      wallets: previous.wallets.map((item) => item.id === walletId ? { ...item, balance: item.balance + (debt.type === 'payable' ? -amount : amount) } : item),
      transactions: [tx, ...previous.transactions],
      debts: previous.debts.map((item) => item.id === debt.id ? { ...item, remaining, notificationIds: complete ? [] : item.notificationIds } : item),
    }));
    close();
  };

  const markDebtPaid = (debt: Debt) => {
    Alert.alert('Tandai lunas?', 'Tindakan ini menutup catatan utang/piutang tanpa membuat transaksi kas otomatis. Gunakan tombol Bayar/Terima agar saldo dompet ikut diperbarui.', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Tandai lunas', onPress: () => {
        cancelNotifications(debt.notificationIds);
        update((previous) => ({ ...previous, debts: previous.debts.map((item) => item.id === debt.id ? { ...item, remaining: 0, notificationIds: [] } : item) }));
      } },
    ]);
  };

  const openNewTransaction = (type: TransactionType = 'expense') => open('transaction', {
    type, amount: '', category: type === 'income' ? 'Gaji' : type === 'transfer' ? 'Transfer' : 'Makanan',
    walletId: data.wallets[0]?.id || '', toWalletId: data.wallets[1]?.id || '', note: '', date: dateISO(),
  });

  const tabTitle: Record<TabKey, string> = {
    home: 'Ringkasan', transactions: 'Transaksi', budgets: 'Anggaran', wallets: 'Dompet', debts: 'Utang & Piutang',
  };

  const renderHeader = () => (
    <View style={styles.headerRow}>
      <View>
        <Text style={styles.headerEyebrow}>DOMPETKU · KEUANGAN PRIBADI</Text>
        <Text style={styles.headerTitle}>{tabTitle[tab]}</Text>
      </View>
      <Pressable style={styles.avatar} onPress={() => Alert.alert('DompetKu', 'Data disimpan secara lokal di perangkat ini. Buat cadangan secara berkala.') }>
        <Text style={{ fontSize: 19 }}>👤</Text>
      </Pressable>
    </View>
  );

  const renderHome = () => {
    const budgetTotal = data.budgets.reduce((sum, item) => sum + item.monthlyLimit, 0);
    const topBudgets = [...data.budgets].sort((a, b) => getSpent(b.category) - getSpent(a.category)).slice(0, 3);
    const latest = data.transactions.slice(0, 4);
    const dueSoon = openDebts.filter((item) => item.dueDate >= dateISO()).sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 2);
    return (
      <>
        <View style={styles.balanceCard}>
          <View style={styles.balanceDecorOne} /><View style={styles.balanceDecorTwo} />
          <View style={styles.balanceTopRow}>
            <Text style={styles.balanceCaption}>TOTAL SELURUH UANG</Text>
            <View style={styles.balancePill}><Text style={styles.balancePillText}>◎ Semua sumber</Text></View>
          </View>
          <Text style={styles.totalBalance}>{money(walletTotal)}</Text>
          <Text style={styles.balanceFootnote}>{data.wallets.length} sumber dana · saldo digabung</Text>
          <View style={styles.balanceDivider} />
          <View style={styles.balanceStats}>
            <View style={{ flex: 1 }}>
              <Text style={styles.balanceStatLabel}>Pemasukan bulan ini</Text>
              <Text style={styles.balanceStatValue}>+{money(monthIncome)}</Text>
            </View>
            <View style={styles.balanceStatDivider} />
            <View style={{ flex: 1 }}>
              <Text style={styles.balanceStatLabel}>Pengeluaran bulan ini</Text>
              <Text style={styles.balanceStatValue}>-{money(monthExpense)}</Text>
            </View>
          </View>
        </View>

        <View style={styles.quickActions}>
          <Pressable style={styles.quickAction} onPress={() => openNewTransaction('income')}>
            <View style={[styles.quickIcon, { backgroundColor: '#E4F8F0' }]}><Text style={{ fontSize: 22 }}>↙️</Text></View>
            <Text style={styles.quickLabel}>Pemasukan</Text>
          </Pressable>
          <Pressable style={styles.quickAction} onPress={() => openNewTransaction('expense')}>
            <View style={[styles.quickIcon, { backgroundColor: '#FFF0F0' }]}><Text style={{ fontSize: 22 }}>↗️</Text></View>
            <Text style={styles.quickLabel}>Pengeluaran</Text>
          </Pressable>
          <Pressable style={styles.quickAction} onPress={() => openNewTransaction('transfer')}>
            <View style={[styles.quickIcon, { backgroundColor: '#EAF3FF' }]}><Text style={{ fontSize: 22 }}>🔁</Text></View>
            <Text style={styles.quickLabel}>Transfer</Text>
          </Pressable>
          <Pressable style={styles.quickAction} onPress={() => open('debt', { person: '', debtType: 'payable', amount: '', dueDate: dateISO(addDays(new Date(), 7)), note: '', reminder: true })}>
            <View style={[styles.quickIcon, { backgroundColor: '#F2ECFF' }]}><Text style={{ fontSize: 22 }}>🤝</Text></View>
            <Text style={styles.quickLabel}>Catat utang</Text>
          </Pressable>
        </View>

        <SectionTitle title="Anggaran bulan ini" action="Lihat semua" onAction={() => setTab('budgets')} />
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <View>
              <Text style={styles.cardEyebrow}>TOTAL BUDGET</Text>
              <Text style={styles.cardBigValue}>{money(budgetTotal)}</Text>
            </View>
            <View style={styles.budgetUsageBadge}><Text style={styles.budgetUsageText}>{budgetTotal > 0 ? `${Math.round((data.budgets.reduce((sum, item) => sum + getSpent(item.category), 0) / budgetTotal) * 100)}% terpakai` : 'Belum diatur'}</Text></View>
          </View>
          {topBudgets.length ? topBudgets.map((budget) => {
            const spent = getSpent(budget.category);
            return (
              <View key={budget.id} style={{ marginTop: 15 }}>
                <View style={styles.rowBetween}>
                  <Text style={styles.budgetLineName}>{budget.icon}  {budget.category}</Text>
                  <Text style={styles.budgetLineAmount}>{money(spent)} / {money(budget.monthlyLimit)}</Text>
                </View>
                <ProgressBar value={budget.monthlyLimit ? spent / budget.monthlyLimit * 100 : 0} color={budget.color} />
              </View>
            );
          }) : (
            <View style={{ marginTop: 10 }}>
              <Text style={styles.mutedText}>Atur batas pengeluaran agar kamu tahu berapa yang aman digunakan setiap hari.</Text>
              <Button label="Buat anggaran pertama" onPress={() => open('budget', { category: 'Makanan', monthlyLimit: '' })} compact />
            </View>
          )}
        </View>

        <SectionTitle title="Sumber uang" action="Kelola" onAction={() => setTab('wallets')} />
        {data.wallets.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingBottom: 3 }}>
            {data.wallets.slice(0, 5).map((wallet) => (
              <View key={wallet.id} style={styles.walletMiniCard}>
                <View style={[styles.walletMiniIcon, { backgroundColor: `${wallet.color}22` }]}><Text style={{ fontSize: 19 }}>{wallet.icon}</Text></View>
                <Text style={styles.walletMiniName} numberOfLines={1}>{wallet.name}</Text>
                <Text style={styles.walletMiniBalance}>{money(wallet.balance)}</Text>
                <Text style={styles.walletMiniType}>{wallet.type}</Text>
              </View>
            ))}
          </ScrollView>
        ) : <EmptyState icon="👛" title="Belum ada sumber uang" subtitle="Tambahkan rekening, dompet digital, atau uang tunai." button="Tambah dompet" onPress={() => open('wallet', { name: '', walletType: 'Bank', balance: '', color: BLUE })} />}

        <SectionTitle title="Utang & piutang" action="Lihat semua" onAction={() => setTab('debts')} />
        <View style={styles.debtSummaryRow}>
          <View style={[styles.debtSummaryCard, { backgroundColor: '#FFF0F1' }]}>
            <Text style={styles.debtSummaryLabel}>Utang saya</Text>
            <Text style={[styles.debtSummaryValue, { color: RED }]}>{money(payableTotal)}</Text>
          </View>
          <View style={[styles.debtSummaryCard, { backgroundColor: '#EAF8F2' }]}>
            <Text style={styles.debtSummaryLabel}>Piutang saya</Text>
            <Text style={[styles.debtSummaryValue, { color: GREEN }]}>{money(receivableTotal)}</Text>
          </View>
        </View>
        {dueSoon.length ? dueSoon.map((debt) => (
          <View key={debt.id} style={styles.dueRow}>
            <Text style={{ fontSize: 20 }}>{debt.type === 'payable' ? '📤' : '📥'}</Text>
            <View style={{ flex: 1 }}><Text style={styles.transactionName}>{debt.person}</Text><Text style={styles.transactionSub}>Jatuh tempo {formatDate(debt.dueDate)}</Text></View>
            <Text style={styles.transactionAmount}>{money(debt.remaining)}</Text>
          </View>
        )) : <Text style={styles.mutedText}>Tidak ada pengingat utang yang akan jatuh tempo.</Text>}

        <SectionTitle title="Transaksi terbaru" action="Lihat semua" onAction={() => setTab('transactions')} />
        <View style={styles.cardNoPadding}>
          {latest.length ? latest.map((tx, index) => (
            <View key={tx.id}>
              <TransactionRow transaction={tx} walletName={walletById(tx.walletId)?.name || 'Dompet dihapus'} budgets={data.budgets} onDelete={() => deleteTransaction(tx)} />
              {index < latest.length - 1 ? <View style={styles.rowDivider} /> : null}
            </View>
          )) : <EmptyState icon="🧾" title="Belum ada transaksi" subtitle="Catat pemasukan atau pengeluaran pertamamu." button="Tambah transaksi" onPress={() => openNewTransaction('expense')} />}
        </View>
      </>
    );
  };

  const renderTransactions = () => {
    const filtered = data.transactions.filter((item) => transactionFilter === 'all' || item.type === transactionFilter);
    return (
      <>
        <View style={styles.summaryStrip}>
          <View style={{ flex: 1 }}><Text style={styles.summaryStripLabel}>Pemasukan bulan ini</Text><Text style={[styles.summaryStripValue, { color: GREEN }]}>{money(monthIncome)}</Text></View>
          <View style={styles.summaryStripDivider} />
          <View style={{ flex: 1 }}><Text style={styles.summaryStripLabel}>Pengeluaran bulan ini</Text><Text style={[styles.summaryStripValue, { color: RED }]}>{money(monthExpense)}</Text></View>
        </View>
        <View style={styles.rowBetween}><Text style={styles.sectionTitle}>Semua aktivitas</Text><Text style={styles.mutedSmall}>{data.transactions.length} transaksi</Text></View>
        <ChoiceChips selected={transactionFilter} onSelect={(value) => setTransactionFilter(value as 'all' | TransactionType)} options={[
          { label: 'Semua', value: 'all' }, { label: 'Pemasukan', value: 'income', icon: '↙️' },
          { label: 'Pengeluaran', value: 'expense', icon: '↗️' }, { label: 'Transfer', value: 'transfer', icon: '🔁' },
        ]} />
        <View style={styles.cardNoPadding}>
          {filtered.length ? filtered.map((tx, index) => (
            <View key={tx.id}>
              <TransactionRow transaction={tx} walletName={walletById(tx.walletId)?.name || 'Dompet dihapus'} budgets={data.budgets} onDelete={() => deleteTransaction(tx)} />
              {index < filtered.length - 1 ? <View style={styles.rowDivider} /> : null}
            </View>
          )) : <EmptyState icon="📒" title="Belum ada catatan" subtitle="Transaksi yang kamu tambahkan akan muncul di sini." button="Catat transaksi" onPress={() => openNewTransaction('expense')} />}
        </View>
        <Button label="＋  Tambah transaksi" onPress={() => openNewTransaction('expense')} />
      </>
    );
  };

  const renderBudgets = () => {
    const totalLimit = data.budgets.reduce((sum, item) => sum + item.monthlyLimit, 0);
    const totalSpent = data.budgets.reduce((sum, item) => sum + getSpent(item.category), 0);
    return (
      <>
        <View style={styles.budgetHero}>
          <Text style={styles.budgetHeroLabel}>ANGGARAN {monthTitle().toUpperCase()}</Text>
          <Text style={styles.budgetHeroTotal}>{money(totalLimit)}</Text>
          <Text style={styles.budgetHeroSub}>Terpakai {money(totalSpent)} · Sisa {money(totalLimit - totalSpent)}</Text>
          <ProgressBar value={totalLimit > 0 ? totalSpent / totalLimit * 100 : 0} color="#FFFFFF" />
        </View>
        <View style={styles.infoBanner}>
          <Text style={{ fontSize: 20 }}>💡</Text>
          <View style={{ flex: 1 }}><Text style={styles.infoBannerTitle}>Panduan budget harian</Text><Text style={styles.infoBannerText}>Budget harian dihitung dari anggaran bulanan ÷ jumlah hari dalam bulan. Sisa harian menyesuaikan sisa budget dan hari yang tersisa.</Text></View>
        </View>
        <SectionTitle title="Anggaran per kategori" action="＋ Tambah" onAction={() => open('budget', { category: '', monthlyLimit: '' })} />
        {data.budgets.length ? data.budgets.map((budget) => {
          const spent = getSpent(budget.category);
          const remaining = budget.monthlyLimit - spent;
          const dailyPlan = budget.monthlyLimit / daysInMonth();
          const dailyRemaining = Math.max(0, remaining) / daysRemaining();
          const count = getPurchaseCount(budget.category);
          const percent = budget.monthlyLimit ? spent / budget.monthlyLimit * 100 : 0;
          return (
            <View key={budget.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <View style={styles.categoryHeading}>
                  <View style={[styles.categoryIcon, { backgroundColor: `${budget.color}25` }]}><Text style={{ fontSize: 20 }}>{budget.icon}</Text></View>
                  <View><Text style={styles.categoryTitle}>{budget.category}</Text><Text style={styles.transactionSub}>{count} kali transaksi bulan ini</Text></View>
                </View>
                <Pressable onPress={() => deleteBudget(budget)}><Text style={styles.deleteLink}>Hapus</Text></Pressable>
              </View>
              <View style={[styles.rowBetween, { marginTop: 17 }]}>
                <Text style={styles.mutedSmall}>Terpakai</Text><Text style={styles.categorySpend}>{money(spent)} <Text style={styles.mutedSmall}>/ {money(budget.monthlyLimit)}</Text></Text>
              </View>
              <ProgressBar value={percent} color={percent > 100 ? RED : budget.color} />
              <View style={styles.dailyGrid}>
                <View style={styles.dailyCell}><Text style={styles.dailyLabel}>Budget per hari</Text><Text style={styles.dailyValue}>{money(dailyPlan)}</Text></View>
                <View style={styles.dailyCell}><Text style={styles.dailyLabel}>Sisa anggaran</Text><Text style={[styles.dailyValue, { color: remaining < 0 ? RED : GREEN }]}>{money(remaining)}</Text></View>
                <View style={styles.dailyCell}><Text style={styles.dailyLabel}>Batas harian tersisa</Text><Text style={styles.dailyValue}>{money(dailyRemaining)}</Text></View>
              </View>
              {percent > 100 ? <Text style={styles.warningText}>⚠️ Anggaran kategori ini sudah terlampaui.</Text> : null}
            </View>
          );
        }) : <EmptyState icon="🎯" title="Atur anggaran pertamamu" subtitle="Contoh: Makanan Rp1.500.000 per bulan. Aplikasi akan menghitung panduan budget harian dan jumlah transaksi." button="＋ Buat anggaran" onPress={() => open('budget', { category: 'Makanan', monthlyLimit: '' })} />}
        <Text style={styles.footnote}>Jumlah pembelian dihitung dari banyaknya transaksi pengeluaran dalam kategori yang sama pada bulan berjalan. Ini bukan jumlah barang yang dibeli.</Text>
      </>
    );
  };

  const renderWallets = () => (
    <>
      <View style={styles.walletTotalCard}>
        <Text style={styles.balanceCaption}>TOTAL SALDO SEMUA SUMBER</Text>
        <Text style={styles.walletTotalValue}>{money(walletTotal)}</Text>
        <Text style={styles.walletTotalHint}>Gabungan {data.wallets.length} rekening dan dompet</Text>
      </View>
      <SectionTitle title="Sumber dana" action="＋ Tambah" onAction={() => open('wallet', { name: '', walletType: 'Bank', balance: '', color: BLUE })} />
      {data.wallets.length ? data.wallets.map((wallet) => (
        <View key={wallet.id} style={styles.walletCard}>
          <View style={[styles.walletIconLarge, { backgroundColor: `${wallet.color}20` }]}><Text style={{ fontSize: 25 }}>{wallet.icon}</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.walletName}>{wallet.name}</Text>
            <Text style={styles.transactionSub}>{wallet.type}</Text>
            <Text style={styles.walletBalance}>{money(wallet.balance)}</Text>
          </View>
          <View style={{ gap: 8 }}>
            <Pressable style={styles.miniAction} onPress={() => open('wallet', { editId: wallet.id, name: wallet.name, walletType: wallet.type, color: wallet.color })}><Text style={styles.miniActionText}>Edit</Text></Pressable>
            <Pressable style={[styles.miniAction, { backgroundColor: '#FFF0F0' }]} onPress={() => deleteWallet(wallet)}><Text style={[styles.miniActionText, { color: RED }]}>Hapus</Text></Pressable>
          </View>
        </View>
      )) : <EmptyState icon="👛" title="Belum ada sumber uang" subtitle="Tambahkan rekening bank, uang tunai, e-wallet, tabungan, atau investasi." button="Tambah sumber dana" onPress={() => open('wallet', { name: '', walletType: 'Bank', balance: '', color: BLUE })} />}
      <View style={styles.infoBanner}><Text style={{ fontSize: 20 }}>🔁</Text><View style={{ flex: 1 }}><Text style={styles.infoBannerTitle}>Pindahkan saldo antar-dompet</Text><Text style={styles.infoBannerText}>Gunakan menu Transfer agar saldo sumber berkurang dan saldo tujuan bertambah tanpa mengubah total uang keseluruhan.</Text><View style={{ marginTop: 8, alignSelf: 'flex-start' }}><Button label="Buat transfer" kind="secondary" compact onPress={() => openNewTransaction('transfer')} /></View></View></View>
    </>
  );

  const renderDebts = () => {
    const overdue = openDebts.filter((item) => item.dueDate < dateISO());
    return (
      <>
        <View style={styles.debtSummaryRow}>
          <View style={[styles.debtSummaryCard, { backgroundColor: '#FFF0F1' }]}><Text style={styles.debtSummaryLabel}>Utang yang harus dibayar</Text><Text style={[styles.debtSummaryValue, { color: RED }]}>{money(payableTotal)}</Text></View>
          <View style={[styles.debtSummaryCard, { backgroundColor: '#EAF8F2' }]}><Text style={styles.debtSummaryLabel}>Piutang yang harus diterima</Text><Text style={[styles.debtSummaryValue, { color: GREEN }]}>{money(receivableTotal)}</Text></View>
        </View>
        {overdue.length ? <View style={styles.overdueBanner}><Text style={{ fontSize: 20 }}>⏰</Text><View style={{ flex: 1 }}><Text style={styles.overdueTitle}>{overdue.length} catatan melewati jatuh tempo</Text><Text style={styles.overdueText}>Periksa dan tindak lanjuti pembayaran atau penagihan.</Text></View></View> : null}
        <SectionTitle title="Daftar utang & piutang" action="＋ Tambah" onAction={() => open('debt', { person: '', debtType: 'payable', amount: '', dueDate: dateISO(addDays(new Date(), 7)), note: '', reminder: true })} />
        {data.debts.length ? data.debts.map((debt) => {
          const paid = debt.remaining <= 0;
          const late = !paid && debt.dueDate < dateISO();
          const isPayable = debt.type === 'payable';
          const progress = debt.amount > 0 ? ((debt.amount - debt.remaining) / debt.amount) * 100 : 0;
          return (
            <View key={debt.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <View style={styles.categoryHeading}>
                  <View style={[styles.categoryIcon, { backgroundColor: isPayable ? '#FFF0F1' : '#EAF8F2' }]}><Text style={{ fontSize: 20 }}>{isPayable ? '📤' : '📥'}</Text></View>
                  <View><Text style={styles.categoryTitle}>{debt.person}</Text><Text style={styles.transactionSub}>{isPayable ? 'Saya berutang' : 'Orang lain berutang'}</Text></View>
                </View>
                <View style={[styles.statusPill, { backgroundColor: paid ? '#EAF8F2' : late ? '#FFF0F1' : '#EAF3FF' }]}><Text style={[styles.statusText, { color: paid ? GREEN : late ? RED : BLUE }]}>{paid ? 'Lunas' : late ? 'Terlambat' : 'Aktif'}</Text></View>
              </View>
              <Text style={styles.debtRemaining}>{money(debt.remaining)}</Text>
              <Text style={styles.transactionSub}>Dari {money(debt.amount)} · jatuh tempo {formatDate(debt.dueDate)}</Text>
              <ProgressBar value={progress} color={paid ? GREEN : BLUE} />
              {debt.note ? <Text style={styles.debtNote}>{debt.note}</Text> : null}
              <View style={styles.rowBetween}>
                <Text style={styles.mutedSmall}>{debt.reminder ? '🔔 Pengingat aktif' : 'Pengingat nonaktif'}</Text>
                {!paid ? <Pressable onPress={() => open('repayment', { debtId: debt.id, amount: String(debt.remaining), walletId: data.wallets[0]?.id || '' })}><Text style={styles.linkText}>{isPayable ? 'Bayar / cicil' : 'Terima pembayaran'}</Text></Pressable> : <Text style={styles.paidLabel}>Selesai</Text>}
              </View>
              {!paid ? <Pressable onPress={() => markDebtPaid(debt)} style={{ marginTop: 8, alignSelf: 'flex-start' }}><Text style={styles.deleteLink}>Tandai lunas tanpa transaksi</Text></Pressable> : null}
            </View>
          );
        }) : <EmptyState icon="🤝" title="Belum ada catatan utang" subtitle="Catat uang yang kamu pinjam atau uang yang dipinjam orang lain, lengkap dengan jatuh tempo dan pengingat." button="＋ Catat utang / piutang" onPress={() => open('debt', { person: '', debtType: 'payable', amount: '', dueDate: dateISO(addDays(new Date(), 7)), note: '', reminder: true })} />}
        <Text style={styles.footnote}>Pengingat menggunakan notifikasi lokal pada iPhone. Izin notifikasi harus diberikan dan aplikasi harus sudah terpasang sebagai aplikasi native yang mendukung Expo Notifications.</Text>
      </>
    );
  };

  const renderModal = () => {
    const title = modal === 'transaction' ? 'Tambah transaksi' : modal === 'wallet' ? (form.editId ? 'Edit sumber dana' : 'Tambah sumber dana') : modal === 'budget' ? 'Atur anggaran kategori' : modal === 'debt' ? 'Catat utang / piutang' : 'Catat pembayaran';
    const chosenDebt = data.debts.find((item) => item.id === String(form.debtId || ''));
    return (
      <Modal visible={modal !== null} transparent animationType="slide" onRequestClose={close} statusBarTranslucent>
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Pressable style={styles.modalBackdrop} onPress={close} />
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}><Text style={styles.modalTitle}>{title}</Text><Pressable onPress={close} style={styles.closeButton}><Text style={{ fontSize: 18, color: MUTED }}>✕</Text></Pressable></View>
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 22 }}>
              {modal === 'transaction' ? (
                <>
                  <Text style={styles.fieldLabel}>JENIS TRANSAKSI</Text>
                  <ChoiceChips selected={String(form.type || 'expense')} onSelect={(value) => setF('type', value)} options={[
                    { label: 'Pengeluaran', value: 'expense', icon: '↗️' }, { label: 'Pemasukan', value: 'income', icon: '↙️' }, { label: 'Transfer', value: 'transfer', icon: '🔁' },
                  ]} />
                  <Field label="Nominal (Rp)" value={String(form.amount || '')} onChange={(v) => setF('amount', v)} placeholder="Contoh: 25000" keyboardType="numeric" />
                  <Text style={styles.fieldLabel}>{form.type === 'transfer' ? 'DARI DOMPET' : 'SUMBER DANA'}</Text>
                  <ChoiceChips selected={String(form.walletId || '')} onSelect={(v) => setF('walletId', v)} options={data.wallets.map((wallet) => ({ label: wallet.name, value: wallet.id, icon: wallet.icon }))} />
                  {form.type === 'transfer' ? (
                    <><Text style={styles.fieldLabel}>KE DOMPET</Text><ChoiceChips selected={String(form.toWalletId || '')} onSelect={(v) => setF('toWalletId', v)} options={data.wallets.map((wallet) => ({ label: wallet.name, value: wallet.id, icon: wallet.icon }))} /></>
                  ) : (
                    <><Text style={styles.fieldLabel}>KATEGORI</Text><View style={styles.categoryChoices}>{(form.type === 'income' ? INCOME_CATEGORIES : expenseCategories).map((item) => (
                      <Pressable key={item.name} onPress={() => setF('category', item.name)} style={[styles.categoryChoice, form.category === item.name && styles.categoryChoiceActive]}>
                        <Text>{item.icon}</Text><Text style={[styles.categoryChoiceText, form.category === item.name && { color: BLUE }]}>{item.name}</Text>
                      </Pressable>
                    ))}</View></>
                  )}
                  <Field label="Tanggal (YYYY-MM-DD)" value={String(form.date || dateISO())} onChange={(v) => setF('date', v)} placeholder="2026-12-04" helper="Gunakan format tahun-bulan-tanggal." />
                  <Field label="Catatan (opsional)" value={String(form.note || '')} onChange={(v) => setF('note', v)} placeholder="Contoh: makan siang di kantin" />
                  <Button label="Simpan transaksi" onPress={saveTransaction} />
                </>
              ) : null}

              {modal === 'wallet' ? (
                <>
                  <Field label="Nama sumber dana" value={String(form.name || '')} onChange={(v) => setF('name', v)} placeholder="Contoh: BCA, DANA, Tunai" />
                  <Text style={styles.fieldLabel}>JENIS SUMBER DANA</Text>
                  <ChoiceChips selected={String(form.walletType || 'Bank')} onSelect={(v) => setF('walletType', v)} options={WALLET_TYPES.map((type) => ({ label: type, value: type, icon: WALLET_ICONS[type] }))} />
                  {!form.editId ? <Field label="Saldo awal (Rp)" value={String(form.balance || '')} onChange={(v) => setF('balance', v)} placeholder="Masukkan saldo saat ini" keyboardType="numeric" helper="Isi saldo aktual yang sudah ada di sumber dana ini." /> : <Text style={styles.helperText}>Saldo tidak diubah saat mengedit nama atau jenis sumber dana.</Text>}
                  <Text style={styles.fieldLabel}>WARNA PENANDA</Text>
                  <View style={styles.colorChoices}>{PALETTE.map((color) => <Pressable key={color} onPress={() => setF('color', color)} style={[styles.colorDot, { backgroundColor: color }, form.color === color && styles.colorDotSelected]} />)}</View>
                  <Button label={form.editId ? 'Simpan perubahan' : 'Tambah sumber dana'} onPress={saveWallet} />
                </>
              ) : null}

              {modal === 'budget' ? (
                <>
                  <Field label="Nama kategori pengeluaran" value={String(form.category || '')} onChange={(v) => setF('category', v)} placeholder="Contoh: Makanan, Kopi, Skincare" helper="Pilih kategori umum di bawah atau ketik kategori buatan sendiri." />
                  <View style={styles.categoryChoices}>{DEFAULT_CATEGORIES.map((item) => (
                    <Pressable key={item.name} onPress={() => setF('category', item.name)} style={[styles.categoryChoice, String(form.category || '').toLowerCase() === item.name.toLowerCase() && styles.categoryChoiceActive]}><Text>{item.icon}</Text><Text style={styles.categoryChoiceText}>{item.name}</Text></Pressable>
                  ))}</View>
                  <Field label="Budget bulanan (Rp)" value={String(form.monthlyLimit || '')} onChange={(v) => setF('monthlyLimit', v)} placeholder="Contoh: 1500000" keyboardType="numeric" />
                  <View style={styles.previewBox}>
                    <Text style={styles.previewTitle}>Perkiraan budget harian</Text>
                    <Text style={styles.previewValue}>{money(numberValue(form.monthlyLimit) / daysInMonth())}</Text>
                    <Text style={styles.helperText}>Dihitung dari budget bulanan dibagi {daysInMonth()} hari pada bulan ini.</Text>
                  </View>
                  <Button label="Simpan anggaran" onPress={saveBudget} />
                </>
              ) : null}

              {modal === 'debt' ? (
                <>
                  <Text style={styles.fieldLabel}>JENIS CATATAN</Text>
                  <ChoiceChips selected={String(form.debtType || 'payable')} onSelect={(v) => setF('debtType', v)} options={[{ label: 'Saya berutang', value: 'payable', icon: '📤' }, { label: 'Orang berutang ke saya', value: 'receivable', icon: '📥' }]} />
                  <Field label="Nama orang / pihak" value={String(form.person || '')} onChange={(v) => setF('person', v)} placeholder="Contoh: Budi" />
                  <Field label="Nominal total (Rp)" value={String(form.amount || '')} onChange={(v) => setF('amount', v)} placeholder="Contoh: 500000" keyboardType="numeric" />
                  <Field label="Tanggal jatuh tempo (YYYY-MM-DD)" value={String(form.dueDate || '')} onChange={(v) => setF('dueDate', v)} placeholder="2026-12-10" />
                  <Field label="Keterangan (opsional)" value={String(form.note || '')} onChange={(v) => setF('note', v)} placeholder="Contoh: pinjaman untuk kebutuhan" />
                  <Pressable style={styles.toggleRow} onPress={() => setF('reminder', !Boolean(form.reminder))}>
                    <View style={{ flex: 1 }}><Text style={styles.toggleTitle}>🔔 Pengingat jatuh tempo</Text><Text style={styles.transactionSub}>Notifikasi sehari sebelum dan pada tanggal jatuh tempo</Text></View>
                    <View style={[styles.toggle, Boolean(form.reminder) && styles.toggleActive]}><View style={[styles.toggleKnob, Boolean(form.reminder) && styles.toggleKnobActive]} /></View>
                  </Pressable>
                  <Button label="Simpan catatan" onPress={saveDebt} />
                </>
              ) : null}

              {modal === 'repayment' && chosenDebt ? (
                <>
                  <View style={styles.previewBox}><Text style={styles.previewTitle}>{chosenDebt.type === 'payable' ? 'Sisa utang' : 'Sisa piutang'} · {chosenDebt.person}</Text><Text style={styles.previewValue}>{money(chosenDebt.remaining)}</Text></View>
                  <Field label="Nominal pembayaran / penerimaan (Rp)" value={String(form.amount || '')} onChange={(v) => setF('amount', v)} placeholder="Masukkan nominal" keyboardType="numeric" helper="Bisa dicicil sebagian atau dilunasi sekaligus." />
                  <Text style={styles.fieldLabel}>{chosenDebt.type === 'payable' ? 'BAYAR DARI DOMPET' : 'UANG DITERIMA KE DOMPET'}</Text>
                  <ChoiceChips selected={String(form.walletId || '')} onSelect={(v) => setF('walletId', v)} options={data.wallets.map((wallet) => ({ label: wallet.name, value: wallet.id, icon: wallet.icon }))} />
                  <Button label={chosenDebt.type === 'payable' ? 'Simpan pembayaran' : 'Simpan penerimaan'} onPress={() => saveRepayment(chosenDebt)} />
                </>
              ) : null}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    );
  };

  const renderContent = () => {
    if (tab === 'home') return renderHome();
    if (tab === 'transactions') return renderTransactions();
    if (tab === 'budgets') return renderBudgets();
    if (tab === 'wallets') return renderWallets();
    return renderDebts();
  };

  if (!hydrated) {
    return <SafeAreaView style={styles.loading}><StatusBar barStyle="dark-content" /><Text style={styles.loadingLogo}>DOMPETKU</Text><Text style={styles.mutedText}>Menyiapkan catatan keuangan...</Text></SafeAreaView>;
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={BG} />
      <View style={styles.appContainer}>
        {renderHeader()}
        <ScrollView style={styles.mainScroll} contentContainerStyle={styles.mainContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {renderContent()}
          <View style={{ height: 18 }} />
        </ScrollView>
        <View style={styles.tabBar}>
          {([
            { key: 'home', icon: '⌂', label: 'Beranda' },
            { key: 'transactions', icon: '↕', label: 'Transaksi' },
            { key: 'budgets', icon: '◷', label: 'Anggaran' },
            { key: 'wallets', icon: '▣', label: 'Dompet' },
            { key: 'debts', icon: '♧', label: 'Utang' },
          ] as { key: TabKey; icon: string; label: string }[]).map((item) => {
            const active = tab === item.key;
            return (
              <Pressable key={item.key} onPress={() => setTab(item.key)} style={styles.tabItem}>
                <View style={[styles.tabIconWrap, active && styles.tabIconWrapActive]}><Text style={[styles.tabIcon, active && styles.tabIconActive]}>{item.icon}</Text></View>
                <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{item.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      {renderModal()}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: BG },
  appContainer: { flex: 1, backgroundColor: BG },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: BG },
  loadingLogo: { color: BLUE, fontWeight: '900', fontSize: 20, letterSpacing: 3, marginBottom: 10 },
  headerRow: { paddingHorizontal: 22, paddingTop: 9, paddingBottom: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerEyebrow: { fontSize: 9, color: BLUE, fontWeight: '900', letterSpacing: 1.5, marginBottom: 5 },
  headerTitle: { fontSize: 25, color: DARK, fontWeight: '900', letterSpacing: -0.5 },
  avatar: { width: 42, height: 42, borderRadius: 15, backgroundColor: '#E4F1FF', alignItems: 'center', justifyContent: 'center' },
  mainScroll: { flex: 1 },
  mainContent: { paddingHorizontal: 18, paddingBottom: 18 },
  balanceCard: { backgroundColor: '#368AF0', borderRadius: 25, padding: 21, overflow: 'hidden', marginBottom: 17 },
  balanceDecorOne: { position: 'absolute', width: 180, height: 180, borderRadius: 90, backgroundColor: 'rgba(255,255,255,0.08)', right: -58, top: -80 },
  balanceDecorTwo: { position: 'absolute', width: 120, height: 120, borderRadius: 60, backgroundColor: 'rgba(255,255,255,0.06)', right: 45, bottom: -80 },
  balanceTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  balanceCaption: { color: 'rgba(255,255,255,0.82)', fontSize: 10, fontWeight: '800', letterSpacing: 1.2 },
  balancePill: { backgroundColor: 'rgba(255,255,255,0.17)', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20 },
  balancePillText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700' },
  totalBalance: { fontSize: 30, color: '#FFFFFF', fontWeight: '900', marginTop: 14, letterSpacing: -0.8 },
  balanceFootnote: { color: 'rgba(255,255,255,0.76)', fontSize: 11, marginTop: 5 },
  balanceDivider: { height: 1, backgroundColor: 'rgba(255,255,255,0.22)', marginVertical: 17 },
  balanceStats: { flexDirection: 'row', alignItems: 'center' },
  balanceStatDivider: { width: 1, height: 34, backgroundColor: 'rgba(255,255,255,0.25)', marginHorizontal: 15 },
  balanceStatLabel: { color: 'rgba(255,255,255,0.75)', fontSize: 10, marginBottom: 5 },
  balanceStatValue: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  quickActions: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 22 },
  quickAction: { alignItems: 'center', width: '24%' },
  quickIcon: { width: 53, height: 53, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 7 },
  quickLabel: { color: '#536782', fontSize: 10, fontWeight: '700' },
  sectionTitleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, marginBottom: 11 },
  sectionTitle: { color: DARK, fontSize: 16, fontWeight: '900' },
  linkText: { color: BLUE, fontWeight: '800', fontSize: 11 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: '#EDF3FA' },
  cardNoPadding: { backgroundColor: '#FFFFFF', borderRadius: 20, paddingHorizontal: 15, borderWidth: 1, borderColor: '#EDF3FA', marginBottom: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardEyebrow: { color: MUTED, fontSize: 9, fontWeight: '800', letterSpacing: 1.1 },
  cardBigValue: { color: DARK, fontSize: 20, fontWeight: '900', marginTop: 5 },
  budgetUsageBadge: { backgroundColor: PALE, paddingVertical: 7, paddingHorizontal: 10, borderRadius: 20 },
  budgetUsageText: { color: BLUE, fontSize: 10, fontWeight: '800' },
  budgetLineName: { color: '#536782', fontSize: 11, fontWeight: '700' },
  budgetLineAmount: { color: DARK, fontSize: 10, fontWeight: '700' },
  progressTrack: { height: 7, backgroundColor: '#EDF2F8', borderRadius: 99, overflow: 'hidden', marginTop: 8 },
  progressFill: { height: 7, borderRadius: 99 },
  mutedText: { color: MUTED, fontSize: 11, lineHeight: 17 },
  mutedSmall: { color: MUTED, fontSize: 10 },
  walletMiniCard: { width: 132, backgroundColor: '#FFFFFF', borderRadius: 17, padding: 12, borderWidth: 1, borderColor: '#EDF3FA' },
  walletMiniIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 9 },
  walletMiniName: { color: DARK, fontSize: 11, fontWeight: '800' },
  walletMiniBalance: { color: BLUE, fontSize: 12, fontWeight: '900', marginTop: 5 },
  walletMiniType: { color: MUTED, fontSize: 9, marginTop: 3 },
  debtSummaryRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  debtSummaryCard: { flex: 1, borderRadius: 18, padding: 14 },
  debtSummaryLabel: { color: '#72839B', fontSize: 10, fontWeight: '700', lineHeight: 15 },
  debtSummaryValue: { fontSize: 15, fontWeight: '900', marginTop: 8 },
  dueRow: { backgroundColor: '#FFFFFF', borderRadius: 15, padding: 13, marginBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 11 },
  transactionRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 13, gap: 10 },
  transactionIcon: { width: 39, height: 39, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  transactionName: { color: DARK, fontSize: 12, fontWeight: '800' },
  transactionSub: { color: MUTED, fontSize: 9, marginTop: 4, lineHeight: 14 },
  transactionAmount: { color: DARK, fontSize: 11, fontWeight: '900' },
  deleteLink: { color: RED, fontSize: 9, fontWeight: '700', marginTop: 5 },
  rowDivider: { height: 1, backgroundColor: '#F0F4F9' },
  emptyState: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 25, alignItems: 'center', marginBottom: 13, borderWidth: 1, borderColor: '#EDF3FA' },
  emptyIcon: { width: 58, height: 58, backgroundColor: PALE, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  emptyTitle: { color: DARK, fontSize: 14, fontWeight: '900', textAlign: 'center' },
  emptySubtitle: { color: MUTED, fontSize: 10, lineHeight: 16, textAlign: 'center', marginTop: 6, maxWidth: 270 },
  button: { minHeight: 47, borderRadius: 15, paddingHorizontal: 17, alignItems: 'center', justifyContent: 'center', marginTop: 12 },
  buttonCompact: { minHeight: 36, paddingHorizontal: 13, borderRadius: 12, marginTop: 9 },
  buttonPrimary: { backgroundColor: BLUE },
  buttonSecondary: { backgroundColor: PALE },
  buttonGhost: { backgroundColor: 'transparent' },
  buttonDanger: { backgroundColor: '#FFF0F0' },
  buttonText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  summaryStrip: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 15, flexDirection: 'row', alignItems: 'center', marginBottom: 20, borderWidth: 1, borderColor: '#EDF3FA' },
  summaryStripLabel: { fontSize: 9, color: MUTED, fontWeight: '700' },
  summaryStripValue: { fontSize: 13, fontWeight: '900', marginTop: 6 },
  summaryStripDivider: { height: 35, width: 1, backgroundColor: '#EAF0F7', marginHorizontal: 12 },
  chipsRow: { gap: 7, paddingVertical: 10, paddingRight: 10 },
  choiceChip: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E7EEF7', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: 5 },
  choiceChipActive: { backgroundColor: PALE, borderColor: '#A9D0FF' },
  choiceChipText: { color: '#71829A', fontSize: 10, fontWeight: '700' },
  choiceChipTextActive: { color: BLUE },
  choiceChipIcon: { fontSize: 11 },
  budgetHero: { backgroundColor: '#3B8EF3', borderRadius: 22, padding: 20, marginBottom: 13 },
  budgetHeroLabel: { color: 'rgba(255,255,255,0.78)', fontSize: 9, fontWeight: '900', letterSpacing: 1.2 },
  budgetHeroTotal: { color: '#FFFFFF', fontSize: 27, fontWeight: '900', marginTop: 9 },
  budgetHeroSub: { color: 'rgba(255,255,255,0.85)', fontSize: 10, marginTop: 5 },
  infoBanner: { backgroundColor: '#EAF4FF', borderRadius: 17, padding: 14, flexDirection: 'row', gap: 10, marginBottom: 15 },
  infoBannerTitle: { color: DARK, fontSize: 11, fontWeight: '900' },
  infoBannerText: { color: '#71839C', fontSize: 9, lineHeight: 15, marginTop: 4 },
  categoryHeading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  categoryIcon: { width: 41, height: 41, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  categoryTitle: { color: DARK, fontSize: 12, fontWeight: '900' },
  categorySpend: { color: DARK, fontSize: 11, fontWeight: '900' },
  dailyGrid: { flexDirection: 'row', marginTop: 16, paddingTop: 13, borderTopWidth: 1, borderTopColor: '#F0F4F8', gap: 5 },
  dailyCell: { flex: 1 },
  dailyLabel: { color: MUTED, fontSize: 8, lineHeight: 12 },
  dailyValue: { color: DARK, fontSize: 10, fontWeight: '900', marginTop: 5 },
  warningText: { color: RED, fontSize: 10, fontWeight: '700', marginTop: 12 },
  footnote: { color: MUTED, fontSize: 9, lineHeight: 15, marginTop: 5, marginBottom: 12 },
  walletTotalCard: { backgroundColor: '#3B8EF3', borderRadius: 22, padding: 20, marginBottom: 18 },
  walletTotalValue: { color: '#FFFFFF', fontSize: 27, fontWeight: '900', marginTop: 10 },
  walletTotalHint: { color: 'rgba(255,255,255,0.76)', fontSize: 10, marginTop: 5 },
  walletCard: { backgroundColor: '#FFFFFF', borderRadius: 19, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10, borderWidth: 1, borderColor: '#EDF3FA' },
  walletIconLarge: { width: 51, height: 51, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  walletName: { color: DARK, fontSize: 13, fontWeight: '900' },
  walletBalance: { color: BLUE, fontSize: 14, fontWeight: '900', marginTop: 7 },
  miniAction: { paddingHorizontal: 10, paddingVertical: 7, backgroundColor: PALE, borderRadius: 9, alignItems: 'center' },
  miniActionText: { color: BLUE, fontSize: 9, fontWeight: '800' },
  overdueBanner: { backgroundColor: '#FFF0F1', borderRadius: 16, padding: 13, flexDirection: 'row', gap: 9, marginBottom: 12 },
  overdueTitle: { color: '#B84F5B', fontSize: 11, fontWeight: '900' },
  overdueText: { color: '#B97980', fontSize: 9, marginTop: 3 },
  statusPill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20 },
  statusText: { fontSize: 9, fontWeight: '900' },
  debtRemaining: { color: DARK, fontSize: 21, fontWeight: '900', marginTop: 15, marginBottom: 2 },
  debtNote: { color: '#657994', fontSize: 10, marginTop: 8, marginBottom: 3 },
  paidLabel: { color: GREEN, fontSize: 10, fontWeight: '900' },
  modalOverlay: { flex: 1, justifyContent: 'flex-end' },
  modalBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(15,35,65,0.42)' },
  modalSheet: { maxHeight: '91%', backgroundColor: '#FFFFFF', borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 20, paddingTop: 10, paddingBottom: Platform.OS === 'ios' ? 24 : 14 },
  modalHandle: { width: 42, height: 4, borderRadius: 3, backgroundColor: '#DDE6F0', alignSelf: 'center', marginBottom: 15 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  modalTitle: { color: DARK, fontSize: 18, fontWeight: '900' },
  closeButton: { width: 33, height: 33, borderRadius: 12, backgroundColor: '#F2F6FB', alignItems: 'center', justifyContent: 'center' },
  fieldWrap: { marginTop: 12 },
  fieldLabel: { color: '#71839B', fontSize: 9, fontWeight: '900', letterSpacing: 0.8, marginTop: 12, marginBottom: 7 },
  input: { minHeight: 47, backgroundColor: '#F6F9FD', borderWidth: 1, borderColor: '#E8EEF6', borderRadius: 13, paddingHorizontal: 13, color: DARK, fontSize: 12 },
  inputMultiline: { minHeight: 75, paddingTop: 12 },
  helperText: { color: MUTED, fontSize: 9, lineHeight: 14, marginTop: 5 },
  categoryChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 6 },
  categoryChoice: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#F6F9FD', borderWidth: 1, borderColor: '#E8EEF6', borderRadius: 11, paddingHorizontal: 10, paddingVertical: 9 },
  categoryChoiceActive: { borderColor: '#9CC9FB', backgroundColor: PALE },
  categoryChoiceText: { color: '#647791', fontSize: 9, fontWeight: '700' },
  colorChoices: { flexDirection: 'row', gap: 12, marginTop: 8, marginBottom: 6 },
  colorDot: { width: 31, height: 31, borderRadius: 16 },
  colorDotSelected: { borderWidth: 3, borderColor: DARK },
  previewBox: { backgroundColor: '#EEF6FF', borderRadius: 14, padding: 14, marginTop: 13 },
  previewTitle: { color: '#6F83A0', fontSize: 10, fontWeight: '800' },
  previewValue: { color: BLUE, fontSize: 20, fontWeight: '900', marginTop: 5 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 13, backgroundColor: '#F6F9FD', borderRadius: 14, marginTop: 15 },
  toggleTitle: { color: DARK, fontSize: 11, fontWeight: '900' },
  toggle: { width: 43, height: 25, borderRadius: 15, backgroundColor: '#CED8E5', padding: 3, justifyContent: 'center' },
  toggleActive: { backgroundColor: BLUE, alignItems: 'flex-end' },
  toggleKnob: { width: 19, height: 19, borderRadius: 10, backgroundColor: '#FFFFFF' },
  toggleKnobActive: { alignSelf: 'flex-end' },
  tabBar: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: '#EAF0F7', paddingTop: 7, paddingBottom: Platform.OS === 'ios' ? 4 : 8 },
  tabItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  tabIconWrap: { width: 37, height: 28, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  tabIconWrapActive: { backgroundColor: PALE },
  tabIcon: { color: '#9BA9BB', fontSize: 20, fontWeight: '700' },
  tabIconActive: { color: BLUE },
  tabLabel: { color: '#9BA9BB', fontSize: 8, fontWeight: '700' },
  tabLabelActive: { color: BLUE, fontWeight: '900' },
});
