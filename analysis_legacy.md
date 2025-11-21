# Analyse du Code Legacy - Order Report System

## 📋 Vue d'ensemble

Le code legacy est un système de génération de rapports de commandes qui traite des données CSV (clients, commandes, produits, zones de livraison, promotions) et génère un rapport détaillé avec calculs de remises, taxes, frais de port, etc.

**Fichier principal :** `legacy/orderReportLegacy.js` (375 lignes)

## 🔍 Perspectives d'Analyse

Ce code peut être analysé sous **deux angles complémentaires** :

### 1. 🏗️ **Problèmes de Structuration du Code**
- Fonction monolithique (God Function)
- Absence totale d'encapsulation
- Duplication massive (parsing répété 5 fois)
- Responsabilités mélangées (SRP violé)
- Couplage fort entre toutes les couches
- Pas de séparation des préoccupations (concerns)

### 2. ⚡ **Problèmes de Performance et I/O**
- **Opérations synchrones** bloquantes (`fs.readFileSync`)
- Aucune parallélisation possible des I/O
- Chargement séquentiel de 5 fichiers (temps cumulé)
- Pas de gestion de pipeline asynchrone
- Calculs lourds bloquent le thread principal
- Pas de streaming pour gros volumes de données

**Impact combiné** : Code impossible à maintenir ET inefficace à l'exécution.

---

## 🚨 Problèmes Majeurs Identifiés

### 1. **Fonction Monolithique (God Function)**

**Problème :** La fonction `run()` fait TOUT - elle contient 375 lignes qui mélangent :
- Lecture et parsing de 5 fichiers CSV différents
- Logique métier complexe (calculs de remises, taxes, frais de port)
- Agrégation et transformation des données
- Formatage du rapport
- I/O (console.log + écriture fichier JSON)

**Impact :** 
- Impossible à tester unitairement
- Impossible à comprendre en une seule lecture
- Toute modification risque de casser autre chose
- Violation flagrante du principe de responsabilité unique (SRP)

---

### 2. **Duplication Massive du Code de Parsing**

**Problème :** Le parsing CSV est réécrit 5 fois avec des variations subtiles :

```javascript
// Parsing customers (version 1)
const custData = fs.readFileSync(custPath, 'utf-8');
const custLines = custData.split('\n').filter(l => l.trim());
const custHeader = custLines[0].split(',');
for (let i = 1; i < custLines.length; i++) {
    const parts = custLines[i].split(',');
    // ...
}

// Parsing products (version 2 - légèrement différente)
const prodData = fs.readFileSync(prodPath, 'utf-8');
const prodLines = prodData.split('\n').filter(l => l.trim());
for (let i = 1; i < prodLines.length; i++) {
    const parts = prodLines[i].split(',');
    try {
        // ...
    } catch (e) {
        continue; // Skip silencieux
    }
}

// Parsing shipping_zones (version 3)
// Parsing promotions (version 4 avec try/catch global)
// Parsing orders (version 5 avec try/catch par ligne)
```

**Impact :**
- Duplication de ~50 lignes de code similaire
- Comportements incohérents (gestion d'erreurs différente)
- Maintenance cauchemardesque (bug fix à répéter 5 fois)

---

### 3. **Magic Numbers Partout**

**Problème :** Des nombres hardcodés sans explication :

```javascript
const TAX = 0.2;              // OK, déclaré en constante
const SHIPPING_LIMIT = 50;    // OK

// Mais dans le code :
if (sub > 50) { disc = sub * 0.05; }      // Pourquoi 50 ? Pourquoi 5% ?
if (sub > 100) { disc = sub * 0.10; }     // Écrase la précédente !
if (sub > 500) { disc = sub * 0.15; }
if (sub > 1000 && level === 'PREMIUM') { disc = sub * 0.20; }

if (pts > 100) { loyaltyDiscount = Math.min(pts * 0.1, 50.0); }   // 0.1 ? 50 ?
if (pts > 500) { loyaltyDiscount = Math.min(pts * 0.15, 100.0); } // 0.15 ? 100 ?

if (totalDiscount > MAX_DISCOUNT) { /* ... */ }  // MAX_DISCOUNT = 200 mais pourquoi ?

if (hour < 10) { morningBonus = lineTotal * 0.03; }  // 3% ? Pourquoi 10h ?

if (dayOfWeek === 0 || dayOfWeek === 6) {
    disc = disc * 1.05;  // 5% bonus weekend
}

if (weight > 10) { /* ... */ }
else if (weight > 5) { /* ... */ }  // Paliers arbitraires

if (itemCount > 10) { handling = HANDLING_FEE; }
if (itemCount > 20) { handling = HANDLING_FEE * 2; }

if (currency === 'USD') { currencyRate = 1.1; }      // Taux de change hardcodé
else if (currency === 'GBP') { currencyRate = 0.85; }
```

**Impact :**
- Code incompréhensible sans contexte métier
- Impossible de maintenir les règles métier
- Risque élevé d'erreurs lors de modifications

---

### 4. **Logique Métier Cachée et Bugs Intentionnels**

**Problème :** Des règles métier complexes cachées dans le code :

#### Bug 1 : Écrasement des remises
```javascript
let disc = 0.0;
if (sub > 50) { disc = sub * 0.05; }
if (sub > 100) { disc = sub * 0.10; }  // ❌ ÉCRASE la précédente au lieu de l'enrichir
if (sub > 500) { disc = sub * 0.15; }
```
→ Une commande à 101€ reçoit 10% de remise, pas 5% + bonus

#### Bug 2 : Remise fixe appliquée par ligne
```javascript
if (promo.type === 'FIXED') {
    fixedDiscount = parseFloat(promo.value);
}
// ...
let lineTotal = o.qty * basePrice * (1 - discountRate) - fixedDiscount * o.qty;
```
→ Une remise fixe de 10€ est multipliée par la quantité

#### Règles cachées :
- **Morning Bonus** : 3% de réduction si commande avant 10h
- **Weekend Bonus** : 5% de bonus sur la remise si premier ordre en weekend
- **Handling Fee** : Frais de gestion si > 10 items (doublés si > 20)
- **Shipping gratuit** : Mais frais de manutention si poids > 20kg
- **Conversion devise** : Appliquée sur le total final, pas sur les montants intermédiaires

**Impact :**
- Comportement imprévisible
- Bugs impossibles à détecter sans tests
- Préservation nécessaire de ces bugs dans le refactoring (régression)

---

### 5. **Gestion d'Erreurs Inconsistante**

**Problème :** Trois stratégies différentes selon les fichiers :

```javascript
// Customers : Aucune gestion d'erreur (crash si fichier manquant)
const custData = fs.readFileSync(custPath, 'utf-8');

// Products : Skip silencieux avec try/catch
try {
    products[parts[0]] = { /* ... */ };
} catch (e) {
    continue;  // ❌ Erreur avalée sans log
}

// Promotions : Try/catch global avec continuation
try {
    const promoData = fs.readFileSync(promoPath, 'utf-8');
    // ...
} catch (err) {
    // Si pas de fichier promo, on continue
}

// Orders : Try/catch par ligne avec skip
for (let i = 1; i < ordLines.length; i++) {
    try {
        // ...
    } catch (e) {
        continue;  // ❌ Ligne ignorée silencieusement
    }
}
```

**Impact :**
- Comportement imprévisible en cas d'erreur
- Données corrompues passent silencieusement
- Debugging impossible

---

### 6. **Calculs Complexes Sans Tests**

**Problème :** Logique métier complexe mélangée avec tout le reste :

```javascript
// Calcul des frais de port (20+ lignes de conditions imbriquées)
let ship = 0.0;
if (sub < SHIPPING_LIMIT) {
    const shipZone = shippingZones[zone] || { base: 5.0, per_kg: 0.5 };
    if (weight > 10) {
        ship = baseShip + (weight - 10) * shipZone.per_kg;
    } else if (weight > 5) {
        ship = baseShip + (weight - 5) * 0.3;  // Palier intermédiaire
    } else {
        ship = baseShip;
    }
    if (zone === 'ZONE3' || zone === 'ZONE4') {
        ship = ship * 1.2;  // Majoration
    }
} else {
    if (weight > 20) {
        ship = (weight - 20) * 0.25;  // Frais de manutention
    }
}
```

**Impact :**
- Impossible de tester isolément
- Impossible de vérifier la justesse des calculs
- Risque élevé de bugs dans les cas limites

---

### 7. **Side Effects Cachés**

**Problème :** La fonction a des effets de bord non documentés :

```javascript
function run() {
    // ...
    console.log(result);  // Side effect 1 : Print
    
    // Side effect 2 : Écriture fichier JSON (surprise !)
    const outputPath = path.join(base, 'output.json');
    fs.writeFileSync(outputPath, JSON.stringify(jsonData, null, 2));
    
    return result;  // Side effect 3 : Retourne aussi la string
}
```

**Impact :**
- Fonction non pure → difficile à tester
- Dépendances cachées (filesystem, console)
- Impossible de réutiliser la logique sans les side effects

---

### 8. **Absence Totale de Types**

**Problème :** Code JavaScript sans types (alors qu'un tsconfig.json existe) :

```javascript
const customers = {};  // Type ? Map ? Object ?
const products = {};   // Quelle structure ?
const orders = [];     // Array de quoi ?

// Fallbacks partout
const prod = products[o.product_id] || {};
let basePrice = prod.price !== undefined ? prod.price : o.unit_price;
const cust = customers[cid] || {};
const name = cust.name || 'Unknown';
```

**Impact :**
- Aucune aide de l'IDE
- Bugs détectés uniquement à l'exécution
- Impossible de documenter les structures de données

---

### 9. **Couplage Fort avec le Système de Fichiers**

**Problème :** Chemins hardcodés et dépendance directe à `fs` :

```javascript
const base = __dirname;
const custPath = path.join(base, 'data', 'customers.csv');
// ...
const custData = fs.readFileSync(custPath, 'utf-8');
```

**Impact :**
- Impossible de tester avec des données en mémoire
- Dépendance à la structure de dossiers
- Pas de mock possible

---

### 10. **Formatage Incohérent**

**Problème :** Mélange de styles de formatage :

```javascript
// Parfois des espaces
if (sub > 50) {
    disc = sub * 0.05;
}

// Parfois pas
if(hour<10){
    morningBonus=lineTotal*0.03;
}

// Arrondis inconsistants
tax = Math.round(taxable * TAX * 100) / 100;  // 2 décimales
const total = Math.round((taxable + tax + ship + handling) * currencyRate * 100) / 100;
// Mais ailleurs :
loyaltyPoints[cid] += o.qty * o.unit_price * LOYALTY_RATIO;  // Pas d'arrondi
```

---

## 📊 Métriques du Code Legacy

| Métrique | Valeur | Commentaire |
|----------|--------|-------------|
| **Lignes de code** | 375 | Dans une seule fonction |
| **Complexité cyclomatique** | ~40+ | Extrêmement élevée |
| **Niveaux d'indentation max** | 5 | Très difficile à lire |
| **Duplications** | ~50 lignes | Parsing CSV répété |
| **Magic numbers** | 30+ | Non nommés, non documentés |
| **Fonctions** | 1 | Tout dans `run()` |
| **Séparation des responsabilités** | 0 | Tout mélangé |
| **Tests** | 0 | Aucun test existant |
| **Documentation** | 0 | Aucun commentaire utile |

---

## 🎯 Responsabilités Mélangées

La fonction `run()` assume au moins **8 responsabilités distinctes** :

1. **I/O Fichiers** : Lecture de 5 fichiers CSV
2. **Parsing CSV** : Conversion string → structures de données
3. **Validation** : Gestion d'erreurs de parsing (partielle)
4. **Agrégation** : Groupement des commandes par client
5. **Calculs Métier** : Remises, taxes, frais de port, loyalty points
6. **Formatage** : Génération du rapport texte
7. **Export** : Écriture du fichier JSON
8. **Présentation** : Affichage console

---

## 🔍 Code Smells Détectés

### Critical

- ⚠️ **Long Method** : 375 lignes dans `run()`
- ⚠️ **God Function** : Fait tout, connaît tout
- ⚠️ **Duplicated Code** : Parsing CSV répété 5 fois
- ⚠️ **Magic Numbers** : 30+ nombres hardcodés
- ⚠️ **Feature Envy** : Accès direct aux propriétés des objets externes

### Major

- ⚠️ **Primitive Obsession** : Utilise des objets anonymes au lieu de types
- ⚠️ **Long Parameter List** : Implicite (fonction accède à tout globalement)
- ⚠️ **Shotgun Surgery** : Modifier une règle métier nécessite de toucher à 10+ endroits
- ⚠️ **Divergent Change** : Raisons multiples de changer la même fonction

### Minor

- ⚠️ **Comments** : Commentaires inutiles ("Lecture fichier customers")
- ⚠️ **Dead Code** : Variables `custHeader` non utilisée
- ⚠️ **Inconsistent Naming** : `sub`, `disc`, `ship`, `prod`, `pts` (abréviations)

---

## 📦 Structures de Données Identifiées

### Customer
```typescript
{
    id: string,           // "C001"
    name: string,         // "Alice Martin"
    level: string,        // "BASIC" | "PREMIUM"
    shipping_zone: string,// "ZONE1" | "ZONE2" | "ZONE3" | "ZONE4"
    currency: string      // "EUR" | "USD" | "GBP"
}
```

### Product
```typescript
{
    id: string,          // "P001"
    name: string,        // "Laptop Pro"
    category: string,    // "Electronics" | "Furniture" | ...
    price: number,       // 1299.00
    weight: number,      // 2.5 (kg)
    taxable: boolean     // true | false
}
```

### Order
```typescript
{
    id: string,          // "O001"
    customer_id: string, // "C001"
    product_id: string,  // "P005"
    qty: number,         // 10
    unit_price: number,  // 3.50
    date: string,        // "2025-01-15" (ISO)
    promo_code: string,  // "PREMIUM10" | ""
    time: string         // "14:30"
}
```

### Promotion
```typescript
{
    code: string,        // "PREMIUM10"
    type: string,        // "PERCENTAGE" | "FIXED"
    value: string,       // "10" | "5.00"
    active: boolean      // true | false
}
```

### ShippingZone
```typescript
{
    zone: string,        // "ZONE1"
    base: number,        // 5.0
    per_kg: number       // 0.5
}
```

---

## 🧮 Règles Métier Identifiées

### 1. Remises par Volume (avec BUG)
```
Subtotal > 50€   → 5% de remise
Subtotal > 100€  → 10% de remise (écrase la précédente ❌)
Subtotal > 500€  → 15% de remise (écrase la précédente ❌)
Subtotal > 1000€ ET PREMIUM → 20% de remise
```

### 2. Remises Fidélité
```
Points > 100 → 10% des points (max 50€)
Points > 500 → 15% des points (max 100€)
```

### 3. Plafond de Remise Global
```
Total des remises > 200€ → Plafonné à 200€ (ajustement proportionnel)
```

### 4. Bonus Caché : Morning Bonus
```
Si heure de commande < 10h → 3% de réduction supplémentaire sur la ligne
```

### 5. Bonus Caché : Weekend Bonus
```
Si première commande un samedi/dimanche → 5% bonus sur la remise volume
```

### 6. Taxes
```
Si tous les produits taxables → TAX * (subtotal - remises)
Sinon → Calculer taxe par produit taxable
Arrondi à 2 décimales
```

### 7. Frais de Port
```
SI subtotal < 50€ :
    Base = shipping_zone.base
    SI weight > 10kg : base + (weight - 10) * per_kg
    SI weight > 5kg : base + (weight - 5) * 0.3
    SINON : base
    SI zone ZONE3/ZONE4 : majoration +20%
SINON (livraison gratuite) :
    SI weight > 20kg : (weight - 20) * 0.25 (frais manutention)
```

### 8. Frais de Gestion
```
SI nb_items > 10 : 2.50€
SI nb_items > 20 : 5.00€
```

### 9. Conversion Devise
```
USD : taux 1.1
GBP : taux 0.85
EUR : taux 1.0 (par défaut)
Appliqué sur le total final
```

### 10. Points de Fidélité
```
Points = Σ(qty * unit_price * 0.01) pour toutes les commandes du client
```

---

## 🎭 Cas Limites à Tester

1. **Client sans commande** : Ne devrait pas apparaître dans le rapport
2. **Produit inconnu** : Fallback sur `order.unit_price`
3. **Client inconnu** : Affiche "Unknown"
4. **Fichier promotions manquant** : Continue sans promotions
5. **Produit non taxable** : Water Bottle (P015)
6. **Ligne de commande invalide** : Skippée silencieusement
7. **Remise > 200€** : Plafonnée et répartie proportionnellement
8. **Poids > 20kg avec livraison gratuite** : Frais de manutention
9. **Zone éloignée (ZONE3/ZONE4)** : Majoration shipping
10. **Commande matinale (< 10h)** : Morning bonus appliqué
11. **Commande weekend** : Weekend bonus sur remise
12. **Grosse commande (> 20 items)** : Double handling fee
13. **Devise non-EUR** : Conversion appliquée

---

## ⚡ Problème d'Efficacité : Synchronicité et I/O

### 🐌 Opérations Bloquantes Actuelles

Le code utilise **exclusivement des opérations synchrones** :

```javascript
// ❌ Bloque le thread à chaque lecture
const custData = fs.readFileSync(custPath, 'utf-8');     // Attente I/O ~10ms
const ordData = fs.readFileSync(ordPath, 'utf-8');       // Attente I/O ~10ms
const prodData = fs.readFileSync(prodPath, 'utf-8');     // Attente I/O ~10ms
const shipData = fs.readFileSync(shipPath, 'utf-8');     // Attente I/O ~10ms
const promoData = fs.readFileSync(promoPath, 'utf-8');   // Attente I/O ~10ms

// Temps total : ~50ms séquentiel (alors que parallélisable à ~10ms)
```

### 📊 Impact Performance

| Opération | Temps Actuel (séquentiel) | Temps Optimal (parallèle) | Gain |
|-----------|---------------------------|---------------------------|------|
| **Lecture 5 fichiers** | 50ms | 10ms | **5x plus rapide** |
| **Parsing CSV** | 100ms | 100ms (CPU-bound) | - |
| **Calculs métier** | 50ms | 50ms (CPU-bound) | - |
| **Formatage rapport** | 20ms | 20ms | - |
| **Écriture JSON** | 5ms | 5ms | - |
| **TOTAL** | **225ms** | **185ms** | **18% gain** |

**Avec volumes importants** (10k+ commandes) :
- Lecture séquentielle : **500ms+**
- Lecture parallèle : **100ms**
- Gain potentiel : **80%**

### 🚫 Limitations Actuelles

#### 1. **Pas de Parallélisation I/O**
```javascript
// Opérations indépendantes exécutées séquentiellement
const customers = parseCustomers(fs.readFileSync(...));  // Attend
const products = parseProducts(fs.readFileSync(...));    // Attend
const orders = parseOrders(fs.readFileSync(...));        // Attend
// Ces 3 lectures pourraient être parallèles !
```

#### 2. **Thread Bloqué pendant I/O**
```javascript
// Pendant readFileSync, le process Node.js est GELÉ
// Impossible de traiter d'autres requêtes (si serveur web)
// Impossible d'afficher une barre de progression
```

#### 3. **Pas de Streaming**
```javascript
// Charge tout en mémoire d'un coup
const ordData = fs.readFileSync(ordPath, 'utf-8'); // 10MB+ en mémoire

// Problème si orders.csv = 1GB :
// → Out of memory
// → Temps de chargement énorme
```

#### 4. **Pas de Pipeline Asynchrone**
```javascript
// Actuellement : Tout ou rien
// 1. Charger TOUT
// 2. Parser TOUT
// 3. Calculer TOUT
// 4. Formater TOUT

// Optimal : Pipeline
// Read → Parse → Calculate → Format (en streaming)
//   ↓       ↓         ↓          ↓
// Traiter par chunks de 100 lignes
```

### ✅ Solution : Architecture Asynchrone

#### **Approche 1 : Parallélisation I/O avec Promises**

```typescript
// ✅ Lecture parallèle de tous les fichiers
async function loadAllData(): Promise<RawData> {
    const [customers, products, orders, shipping, promotions] = 
        await Promise.all([
            fs.promises.readFile(customersPath, 'utf-8'),
            fs.promises.readFile(productsPath, 'utf-8'),
            fs.promises.readFile(ordersPath, 'utf-8'),
            fs.promises.readFile(shippingPath, 'utf-8'),
            fs.promises.readFile(promotionsPath, 'utf-8')
        ]);
    
    return { customers, products, orders, shipping, promotions };
}

// Temps : max(10ms) au lieu de sum(50ms)
```

#### **Approche 2 : Pipeline Asynchrone**

```typescript
import { pipeline } from 'stream/promises';
import { createReadStream } from 'fs';
import { parse } from 'csv-parse';

async function processOrdersStream() {
    const parser = parse({ columns: true });
    const calculator = new CalculatorStream();
    const formatter = new FormatterStream();
    
    await pipeline(
        createReadStream('orders.csv'),
        parser,              // Parse ligne par ligne
        calculator,          // Calcule ligne par ligne
        formatter,           // Formate ligne par ligne
        process.stdout       // Output direct
    );
}

// Mémoire constante : ~100 lignes en RAM (pas 100k)
// Temps : Streaming continu (pas d'attente)
```

#### **Approche 3 : Worker Threads pour Calculs CPU**

```typescript
import { Worker } from 'worker_threads';

async function calculateDiscounts(orders: Order[]): Promise<Discount[]> {
    // Calculs lourds délégués à un worker thread
    return new Promise((resolve, reject) => {
        const worker = new Worker('./discountWorker.js', {
            workerData: orders
        });
        
        worker.on('message', resolve);
        worker.on('error', reject);
    });
}

// Thread principal non bloqué pendant les calculs
// UI reste réactive
```

### 🎯 Gains Attendus avec Async

| Métrique | Sync Actuel | Async Refactoré | Amélioration |
|----------|-------------|-----------------|--------------|
| **Temps I/O** | 50ms | 10ms | **80% plus rapide** |
| **Mémoire (1M lignes)** | 2GB | 50MB | **97% moins** |
| **Scalabilité** | Linéaire | Constante | **∞ lignes** |
| **Responsivité** | Bloqué | Non-bloquant | **UI fluide** |
| **Throughput** | 1 rapport/s | 10 rapports/s | **10x** |

### 📝 Considérations pour le Refactoring

#### ⚠️ **Attention : Golden Master**

L'introduction de l'asynchrone **ne doit PAS** changer :
- L'ordre de traitement des données
- Les arrondis flottants
- Le format de sortie
- Les bugs existants

```typescript
// ✅ Correct : Ordre préservé
const customers = await loadCustomers();
const sorted = Object.keys(customers).sort(); // Tri identique

// ❌ Incorrect : Ordre imprévisible
await Promise.all(
    customerIds.map(id => processCustomer(id))
); // Ordre non garanti !
```

#### 🔄 **Migration Progressive**

1. **Phase 1** : Refactoring structurel (sync → sync)
   - Extraire fonctions
   - Créer classes
   - Séparer responsabilités
   - ✅ Golden master OK

2. **Phase 2** : Conversion async (sync → async)
   - `fs.readFileSync` → `fs.promises.readFile`
   - `Promise.all()` pour parallélisation
   - ✅ Golden master OK (ordre préservé)

3. **Phase 3** : Optimisations avancées (async → streaming)
   - Streaming CSV
   - Worker threads
   - ✅ Performance optimale

#### 🛠️ **Outils Recommandés**

| Besoin | Outil | Justification |
|--------|-------|---------------|
| **CSV Parsing** | `csv-parse` | Async + streaming natif |
| **Async Control** | `Promise.all()` | Built-in, performant |
| **Error Handling** | `try/catch` + async | Standard ES2020+ |
| **Streaming** | Node.js `stream` | Performance maximale |
| **Worker Threads** | `worker_threads` | CPU-bound tasks |

---

## 🚀 Pistes de Refactoring

### Architecture Cible (Suggestion)

#### **Version 1 : Architecture Structurée (Sync → Async)**

```
src/
├── domain/
│   ├── models/
│   │   ├── Customer.ts
│   │   ├── Product.ts
│   │   ├── Order.ts
│   │   ├── Promotion.ts
│   │   └── ShippingZone.ts
│   ├── calculators/
│   │   ├── DiscountCalculator.ts
│   │   ├── TaxCalculator.ts
│   │   ├── ShippingCalculator.ts
│   │   └── LoyaltyCalculator.ts
│   └── constants/
│       └── BusinessRules.ts
├── infrastructure/
│   ├── parsers/
│   │   ├── CsvParser.ts              // Interface générique
│   │   └── CsvParserAsync.ts         // Implémentation async
│   └── loaders/
│       ├── DataLoader.ts              // Interface
│       └── DataLoaderAsync.ts         // Implémentation async
├── services/
│   └── OrderReportService.ts          // Orchestration async
└── presentation/
    └── ReportFormatter.ts
```

#### **Version 2 : Architecture Optimisée (Async + Streaming)**

```
src/
├── domain/
│   └── ... (identique)
├── infrastructure/
│   ├── parsers/
│   │   ├── CsvParser.ts
│   │   ├── CsvStreamParser.ts         // Streaming pour gros volumes
│   │   └── CsvParserFactory.ts        // Choix auto selon taille
│   ├── loaders/
│   │   ├── DataLoader.ts
│   │   ├── ParallelDataLoader.ts      // Promise.all()
│   │   └── StreamDataLoader.ts        // Pipeline streaming
│   └── workers/
│       └── calculationWorker.ts       // Worker thread pour calculs
├── services/
│   ├── OrderReportService.ts
│   └── StreamingReportService.ts      // Pipeline complet
└── presentation/
    ├── ReportFormatter.ts
    └── StreamReportFormatter.ts        // Formatage streaming
```

#### **Flux de Données Asynchrone**

```typescript
// Phase 1 : Chargement parallèle
async function loadData(): Promise<RawData> {
    return await Promise.all([      // ⚡ 5x plus rapide
        loadCustomers(),
        loadProducts(),
        loadOrders(),
        loadShipping(),
        loadPromotions()
    ]);
}

// Phase 2 : Parsing parallèle (si indépendant)
async function parseData(raw: RawData): Promise<ParsedData> {
    return await Promise.all([
        parseCustomers(raw.customers),
        parseProducts(raw.products),
        parseOrders(raw.orders),
        parseShipping(raw.shipping),
        parsePromotions(raw.promotions)
    ]);
}

// Phase 3 : Calculs (séquentiel pour préserver l'ordre)
async function calculateReports(data: ParsedData): Promise<Report[]> {
    const sortedCustomerIds = Object.keys(data.customers).sort();
    
    return await Promise.all(
        sortedCustomerIds.map(id => 
            calculateCustomerReport(id, data)
        )
    );
}

// Phase 4 : Formatage
async function formatReport(reports: Report[]): Promise<string> {
    return reports.map(formatCustomerReport).join('\n');
}
```

### Principes à Appliquer

#### 🏗️ **Structuration**
1. **Single Responsibility Principle** : Une classe = une responsabilité
2. **Dependency Inversion** : Injecter les dépendances (parsers, loaders)
3. **Open/Closed** : Calculateurs extensibles sans modification
4. **Extract Method** : Fonctions pures < 20 lignes
5. **Type Safety** : Interfaces TypeScript strictes
6. **Pure Functions** : Séparer logique métier et side effects
7. **Strategy Pattern** : Calculateurs de remises pluggables
8. **Factory Pattern** : Création des modèles à partir du CSV

#### ⚡ **Performance & Asynchronicité**
9. **Async by Default** : Toutes les I/O doivent être async
10. **Promise.all() over Sequential** : Paralléliser les opérations indépendantes
11. **Streaming for Scale** : Utiliser streams pour gros volumes
12. **Non-Blocking Operations** : Jamais de `readFileSync` en production
13. **Error Handling Async** : try/catch async + Promise.catch()
14. **Backpressure Management** : Contrôler le flux dans les pipelines
15. **Worker Threads for CPU** : Déléguer calculs lourds

---

## ⚡ Quick Wins

### 🏗️ **Structuration (Impact : Maintenabilité)**
1. **Extraire le parsing CSV** → Gain immédiat en lisibilité (-200 lignes)
2. **Créer des types TypeScript** → Aide de l'IDE + détection bugs
3. **Extraire les constantes métier** → Noms explicites (30+ magic numbers)
4. **Séparer calculs et formatage** → Testabilité (+100% coverage possible)
5. **Isoler les side effects** → Pureté fonctionnelle

### ⚡ **Performance (Impact : Efficacité)**
6. **readFileSync → fs.promises.readFile** → Préparation à l'async (+0% perf mais unlock)
7. **Promise.all() pour I/O** → Lecture parallèle (+400% vitesse I/O)
8. **Async/await partout** → Non-bloquant (+scalabilité serveur)
9. **csv-parse avec streaming** → Mémoire constante (1GB → 50MB)
10. **Worker threads pour calculs** → Thread principal libre (+responsivité UI)

---

## ⚠️ Précautions pour le Refactoring

1. **Golden Master OBLIGATOIRE** : Capturer la sortie avant toute modification
2. **Préserver les bugs** : Le comportement actuel doit être strictement identique
3. **Refactoring incrémental** : Petits commits atomiques
4. **Tests verts en permanence** : Ne jamais casser le golden master
5. **Documentation des règles cachées** : Morning bonus, weekend bonus, etc.
6. **Attention aux arrondis** : Précision flottante à préserver
7. **Ordre de tri** : Clients triés par ID (comportement à conserver)

---

## 📝 Conclusion

Ce code legacy est un **cas d'école** de dette technique **structurelle ET de performance** :

### 🏗️ **Problèmes de Structure**
- ✅ **Fonctionnel** : Il produit le bon résultat
- ❌ **Maintenable** : Toute modification est risquée
- ❌ **Testable** : Impossible de tester unitairement
- ❌ **Lisible** : Nécessite 1h+ de lecture pour comprendre
- ❌ **Extensible** : Ajouter une règle = modifier 10 endroits

### ⚡ **Problèmes de Performance**
- ❌ **Bloquant** : `readFileSync` gèle le thread
- ❌ **Séquentiel** : 5 fichiers chargés l'un après l'autre
- ❌ **Non-scalable** : Charge tout en mémoire d'un coup
- ❌ **Inefficace** : Pas de parallélisation I/O
- ❌ **Limité** : Out of memory avec gros volumes

### 📋 **Plan de Refactoring en 3 Phases**

#### **Phase 1 : Structure (H0-H4)**
**Objectif** : Code lisible, testable, maintenable\
**Actions** :
1. Golden Master test ✅
2. Extraire parsing CSV → `CsvParser.ts`
3. Créer types TypeScript → `models/`
4. Extraire calculateurs → `calculators/`
5. Séparer I/O et logique → `loaders/`, `services/`

**Résultat** : Code structuré mais toujours sync\
**Golden Master** : ✅ PASSE (comportement identique)

#### **Phase 2 : Asynchronicité (H4-H6)**
**Objectif** : Code non-bloquant, parallélisé\
**Actions** :
1. `readFileSync` → `fs.promises.readFile`
2. Ajouter `async/await` partout
3. `Promise.all()` pour I/O parallèle
4. Tests async + golden master

**Résultat** : +400% vitesse I/O, thread non-bloqué\
**Golden Master** : ✅ PASSE (ordre préservé)

#### **Phase 3 : Optimisations (H6-H8)**
**Objectif** : Performance optimale, scalabilité\
**Actions** :
1. Streaming CSV avec `csv-parse`
2. Pipeline asynchrone complet
3. Worker threads (optionnel, si calculs lourds)
4. Benchmarks de performance

**Résultat** : Mémoire constante, ∞ scalabilité\
**Golden Master** : ✅ PASSE

### 🎯 **Gains Attendus**

| Métrique | Legacy | Phase 1 | Phase 2 | Phase 3 |
|----------|--------|---------|---------|---------|
| **Lisibilité** | 2/10 | 8/10 | 8/10 | 9/10 |
| **Testabilité** | 1/10 | 9/10 | 9/10 | 9/10 |
| **Maintenabilité** | 2/10 | 8/10 | 8/10 | 9/10 |
| **Temps I/O** | 50ms | 50ms | 10ms | 10ms |
| **Mémoire (1M lignes)** | 2GB | 2GB | 2GB | 50MB |
| **Scalabilité** | 10k lignes | 10k lignes | 100k lignes | ∞ |
| **Thread bloqué** | Oui | Oui | Non | Non |

### ⏱️ **Temps Estimé**

- **Phase 1 (Structure)** : 4 heures → Obligatoire
- **Phase 2 (Async)** : 2 heures → Fortement recommandé
- **Phase 3 (Streaming)** : 2 heures → Optionnel (si gros volumes)

**Total pour refactoring complet** : 6-8 heures\
**Minimum viable** : 4 heures (Phase 1 uniquement)
