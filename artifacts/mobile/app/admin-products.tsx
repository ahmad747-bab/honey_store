import { useMemo, useState } from 'react';
import { Switch, View } from 'react-native';
import { Button, Card, Field, Pill, Row, T, Thumb, Trio } from '@/components/admin/AdminKit';
import { AdminList, type Act } from '@/components/admin/AdminList';
import { useColors } from '@/hooks/useColors';
import { count, money, type ProductFile, type ProductRow } from '@/lib/admin';

/** Arabic keyboards type ٠١٢: read them as numbers. */
const digits = (text: string) => text.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/٫/g, '.').replace(/[^\d.]/g, '');

function ProductLine({ product }: { product: ProductRow }) {
  return (
    <Row gap={11}>
      <Thumb size={54} uri={product.image} />
      <View style={{ flex: 1, gap: 3 }}>
        <T numberOfLines={1} size={14.5} weight="bold">{product.name}</T>
        <T size={12} soft>{`${product.from === product.to ? money(product.from) : `${money(product.from)} لـ ${money(product.to)}`} ليرة`}</T>
        <Row gap={6} style={{ flexWrap: 'wrap' }}>
          {!product.active ? <Pill icon="eye-off-outline" label="مخفي" tone="dark" /> : null}
          {product.out > 0 ? <Pill label={product.out === product.count ? 'خلصان' : `${count(product.out, 'حجم', 'حجمين', 'أحجام')} خلصان`} tone="red" /> : null}
          {product.low > 0 ? <Pill label={`${count(product.low, 'حجم', 'حجمين', 'أحجام')} عم يخلص`} tone="amber" /> : null}
          <T size={12} soft>{`${count(product.stock, 'قطعة', 'قطعتين', 'قطع')} بالمخزن`}</T>
        </Row>
      </View>
    </Row>
  );
}

type Draft = Record<number, { price: string; stock: string; active: boolean }>;

function ProductDetails({ product, act, busy }: { product: ProductFile; act: Act; busy: boolean }) {
  const colors = useColors();
  const [draft, setDraft] = useState<Draft>({});
  const sizes = product.sizes.map((size) => ({ ...size, now: draft[size.id] ?? { price: String(size.price), stock: String(size.stock), active: size.active } }));
  const changed = useMemo(
    () => sizes.filter((s) => Number(s.now.price) !== s.price || Number(s.now.stock) !== s.stock || s.now.active !== s.active),
    [sizes],
  );
  const missing = sizes.some((s) => s.now.price === '' || s.now.stock === '');
  const edit = (id: number, now: Draft[number], change: Partial<Draft[number]>) => setDraft((all) => ({ ...all, [id]: { ...now, ...change } }));
  const save = async () => {
    // Only what changed is sent; "was" keeps sales made meanwhile.
    const body = Object.fromEntries(
      changed.map((s) => [s.id, { price: Number(s.now.price), stock: Math.round(Number(s.now.stock)), was: s.stock, cost: s.cost, active: s.now.active }]),
    );
    if (await act(`products/${product.id}/sizes`, { sizes: body })) setDraft({});
  };
  return (
    <>
      <Row gap={12}>
        <Thumb size={64} uri={product.image} />
        <View style={{ flex: 1 }}>
          <T size={20} weight="title">{product.name}</T>
          <T size={12} soft>{product.category}</T>
          {product.offers.length ? <Row style={{ flexWrap: 'wrap', marginTop: 3 }}>{product.offers.map((offer) => <Pill icon="tag-heart-outline" key={offer} label={offer} />)}</Row> : null}
        </View>
      </Row>
      <Trio
        items={[
          { label: 'انباع', value: String(product.sold.count) },
          { label: 'المبيعات', value: money(product.sold.sales) },
          { label: product.sold.profit < 0 ? 'الخسارة' : 'الربح', value: money(Math.abs(product.sold.profit)), tone: product.sold.profit < 0 ? 'bad' : 'good' },
        ]}
      />
      {sizes.map((size) => (
        <Card key={size.id} style={{ opacity: size.now.active ? 1 : 0.7 }} testID={`size-${size.id}`}>
          <Row>
            <T size={14} style={{ flex: 1 }} weight="bold">{size.label}</T>
            {size.state === 'out' ? <Pill label="خلصان" tone="red" /> : size.state === 'low' ? <Pill label="عم يخلص" tone="amber" /> : null}
            <T size={11.5} soft>{size.now.active ? 'معروض' : 'مخفي'}</T>
            <Switch
              accessibilityLabel={`عرض حجم ${size.label}`}
              onValueChange={(active) => edit(size.id, size.now, { active })}
              testID={`size-active-${size.id}`}
              thumbColor="#ffffff"
              trackColor={{ false: colors.border, true: '#f2a516' }}
              value={size.now.active}
              {...{ activeThumbColor: '#ffffff' }}
            />
          </Row>
          <Row gap={10}>
            <Field inputMode="decimal" label="السعر (ليرة)" onChangeText={(text) => edit(size.id, size.now, { price: digits(text) })} selectTextOnFocus testID={`size-price-${size.id}`} value={size.now.price} />
            <Field inputMode="numeric" label="الكمية بالمخزن" onChangeText={(text) => edit(size.id, size.now, { stock: digits(text).replace('.', '') })} selectTextOnFocus testID={`size-stock-${size.id}`} value={size.now.stock} />
          </Row>
          {size.cost ? <T size={11.5} soft>{`كلفته ${money(size.cost)}، ربح القطعة ${money(Number(size.now.price) - size.cost)} ليرة.`}</T> : null}
        </Card>
      ))}
      <Button busy={busy} disabled={changed.length === 0 || missing} icon="content-save-outline" label={changed.length ? `احفظ (${count(changed.length, 'حجم', 'حجمين', 'أحجام')})` : 'ما في تغيير لينحفظ'} onPress={() => void save()} testID="product-save" />
      <Button disabled={busy} icon={product.active ? 'eye-off-outline' : 'eye-outline'} kind="quiet" label={product.active ? 'أخفِ المنتج من المتجر' : 'رجّع المنتج للمتجر'} onPress={() => void act(`products/${product.id}/show`, { visible: !product.active })} testID="product-show" />
    </>
  );
}

export default function AdminProductsScreen() {
  return (
    <AdminList<ProductRow, ProductFile>
      empty={{ icon: 'beehive-outline', title: 'ما في منتجات هون', body: 'هالتصنيف فاضي، وهاد شي منيح.' }}
      file={(product, { act, busy }) => <ProductDetails act={act} busy={busy} product={product} />}
      filters={[
        { key: 'all', label: 'الكل' },
        { key: 'out', label: 'خلصان', alert: true },
        { key: 'low', label: 'عم يخلص' },
        { key: 'hidden', label: 'مخفي' },
      ]}
      hint="دوّر على منتج"
      row={(product) => <ProductLine product={product} />}
      section="products"
      title="المنتجات"
    />
  );
}
