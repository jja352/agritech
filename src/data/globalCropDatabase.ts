export type CropCategory =
  | "Cereal Crops"
  | "Cash Crops"
  | "Pulses & Legumes"
  | "Fruits"
  | "Vegetables"
  | "Oilseed Crops"
  | "Spices & Medicinal"
  | "Forage & Tree Nuts";

export interface GlobalCropSpec {
  id: string;
  name: string;
  scientificName: string;
  category: CropCategory;
  regions: string[];
  season: string;
  optimalMoistureMin: number;
  optimalMoistureMax: number;
  optimalPhMin: number;
  optimalPhMax: number;
  optimalTempMinC: number;
  optimalTempMaxC: number;
  daysToMaturity: string;
  waterRequirement: "Low" | "Moderate" | "High";
  fertilizerNpk: string;
  commonDiseases: string[];
  isCustom?: boolean;
}

export const CROP_CATEGORIES: CropCategory[] = [
  "Cereal Crops",
  "Cash Crops",
  "Pulses & Legumes",
  "Fruits",
  "Vegetables",
  "Oilseed Crops",
  "Spices & Medicinal",
  "Forage & Tree Nuts",
];

type CompactCropTuple = [
  name: string,
  scientificName: string,
  category: CropCategory,
  regions: string[],
  season: string,
  moistureMin: number,
  moistureMax: number,
  phMin: number,
  phMax: number,
  tempMin: number,
  tempMax: number,
  maturity: string,
  water: "Low" | "Moderate" | "High",
  npk: string,
  diseases: string[]
];

const RAW_GLOBAL_CROPS: CompactCropTuple[] = [
  // A. Cereal Crops
  ["Wheat", "Triticum aestivum", "Cereal Crops", ["Pakistan", "Global Temperate", "South Asia"], "Rabi (Winter)", 40, 60, 6.0, 7.5, 12, 25, "120–150 days", "Moderate", "120-60-40 kg/ha", ["Stripe Rust (Yellow Rust)", "Leaf Rust", "Loose Smut", "Powdery Mildew"]],
  ["Rice", "Oryza sativa", "Cereal Crops", ["Pakistan (Basmati Belt)", "Asia", "Global Tropics"], "Kharif (Summer)", 65, 85, 5.5, 7.0, 22, 35, "110–145 days", "High", "120-60-60 kg/ha", ["Rice Blast", "Bacterial Leaf Blight", "Sheath Blight", "Brown Spot"]],
  ["Maize", "Zea mays", "Cereal Crops", ["Pakistan", "Americas", "Global"], "Kharif / Spring", 45, 65, 5.8, 7.2, 18, 32, "90–120 days", "Moderate", "150-75-50 kg/ha", ["Northern Corn Leaf Blight", "Common Rust", "Stalk Rot", "Maize Streak"]],
  ["Barley", "Hordeum vulgare", "Cereal Crops", ["Pakistan", "Middle East", "Europe"], "Rabi (Winter)", 35, 55, 6.5, 8.0, 10, 22, "100–130 days", "Low", "60-30-20 kg/ha", ["Net Blotch", "Powdery Mildew", "Covered Smut"]],
  ["Oats", "Avena sativa", "Cereal Crops", ["Pakistan (Potohar)", "North America", "Europe"], "Rabi (Cool Season)", 42, 62, 5.5, 7.0, 10, 22, "95–120 days", "Moderate", "80-40-30 kg/ha", ["Crown Rust", "Barley Yellow Dwarf", "Loose Smut"]],
  ["Sorghum", "Sorghum bicolor", "Cereal Crops", ["Pakistan (Thar/Sindh)", "Africa", "Dryland Global"], "Kharif (Summer)", 30, 52, 5.5, 8.0, 24, 38, "95–120 days", "Low", "80-40-40 kg/ha", ["Anthracnose", "Grain Mold", "Downy Mildew"]],
  ["Millet (Pearl Millet / Bajra)", "Cenchrus americanus", "Cereal Crops", ["Pakistan (Arid Zones)", "Sub-Saharan Africa", "India"], "Kharif (Summer)", 28, 48, 5.5, 7.8, 25, 40, "75–95 days", "Low", "60-30-20 kg/ha", ["Downy Mildew", "Ergot", "Smut"]],
  ["Rye", "Secale cereale", "Cereal Crops", ["Northern Europe", "North America", "Highlands"], "Winter Hardy", 35, 55, 5.0, 7.0, 5, 20, "130–160 days", "Low", "70-35-35 kg/ha", ["Ergot", "Leaf Rust", "Snow Mold"]],
  ["Triticale", "× Triticosecale", "Cereal Crops", ["Europe", "Australia", "South Asia"], "Rabi / Winter", 38, 58, 5.5, 7.5, 10, 24, "120–140 days", "Moderate", "100-50-40 kg/ha", ["Leaf Blotch", "Stripe Rust", "Fusarium Head Blight"]],
  ["Quinoa", "Chenopodium quinoa", "Cereal Crops", ["Andes", "Pakistan (Trial Arid)", "Global"], "Spring / Cool", 30, 50, 6.0, 8.2, 10, 24, "100–130 days", "Low", "80-40-40 kg/ha", ["Downy Mildew", "Leaf Spot", "Damping Off"]],

  // B. Cash Crops
  ["Cotton", "Gossypium hirsutum", "Cash Crops", ["Pakistan (Multan/Sindh)", "USA", "Central Asia"], "Kharif (Summer)", 42, 62, 6.0, 8.0, 24, 38, "150–180 days", "Moderate", "140-60-60 kg/ha", ["Cotton Leaf Curl Virus", "Boll Rot", "Bacterial Blight", "Alternaria Leaf Spot"]],
  ["Sugarcane", "Saccharum officinarum", "Cash Crops", ["Pakistan (Indus Basin)", "Brazil", "India"], "Spring / Autumn", 55, 78, 6.0, 7.8, 24, 38, "300–365 days", "High", "200-90-90 kg/ha", ["Red Rot", "Whip Smut", "Pokkah Boeng", "Ratoon Stunting"]],
  ["Tobacco", "Nicotiana tabacum", "Cash Crops", ["Pakistan (KP/Swabi)", "Americas", "China"], "Spring / Kharif", 45, 65, 5.5, 6.8, 18, 30, "90–120 days", "Moderate", "90-60-120 kg/ha", ["Tobacco Mosaic Virus", "Black Shank", "Blue Mold"]],
  ["Jute", "Corchorus olitorius", "Cash Crops", ["Bangladesh", "Eastern India", "Humid Tropics"], "Monsoon / Summer", 60, 80, 6.0, 7.5, 25, 36, "110–130 days", "High", "60-30-30 kg/ha", ["Stem Rot", "Black Band", "Anthracnose"]],
  ["Sugar Beet", "Beta vulgaris", "Cash Crops", ["Pakistan (KP/Punjab)", "Europe", "North America"], "Rabi / Autumn", 48, 68, 6.5, 8.0, 14, 24, "150–180 days", "Moderate", "120-70-90 kg/ha", ["Cercospora Leaf Spot", "Rhizoctonia Root Rot", "Curly Top Virus"]],
  ["Tea", "Camellia sinensis", "Cash Crops", ["Pakistan (Mansehra Highlands)", "Sri Lanka", "East Asia"], "Perennial", 55, 75, 4.5, 5.5, 16, 28, "Perennial flush", "High", "150-40-80 kg/ha", ["Blister Blight", "Grey Blight", "Red Rust"]],
  ["Coffee", "Coffea arabica", "Cash Crops", ["Latin America", "East Africa", "Highland Tropics"], "Perennial", 50, 70, 5.5, 6.5, 15, 24, "Perennial (3–4 yrs)", "Moderate", "140-40-120 kg/ha", ["Coffee Leaf Rust", "Coffee Berry Disease", "Brown Eye Spot"]],
  ["Cocoa", "Theobroma cacao", "Cash Crops", ["West Africa", "Equatorial Americas", "SE Asia"], "Perennial Tropical", 60, 80, 5.5, 7.0, 22, 32, "Perennial (3–5 yrs)", "High", "100-50-150 kg/ha", ["Black Pod Disease", "Witches' Broom", "Frosty Pod Rot"]],

  // C. Pulses and Legumes
  ["Chickpea", "Cicer arietinum", "Pulses & Legumes", ["Pakistan (Thal Desert)", "India", "Mediterranean"], "Rabi (Winter)", 30, 50, 6.0, 8.0, 15, 28, "110–135 days", "Low", "20-50-20 kg/ha", ["Ascochyta Blight", "Fusarium Wilt", "Botrytis Grey Mold"]],
  ["Lentil", "Lens culinaris", "Pulses & Legumes", ["Pakistan (Narowal/Chakwal)", "Canada", "Middle East"], "Rabi (Winter)", 32, 52, 6.0, 7.5, 12, 24, "105–130 days", "Low", "20-45-20 kg/ha", ["Ascochyta Blight", "Stemphylium Blight", "Rust"]],
  ["Mung Bean", "Vigna radiata", "Pulses & Legumes", ["Pakistan (Punjab)", "South Asia", "SE Asia"], "Kharif / Spring", 38, 58, 6.2, 7.5, 24, 35, "65–80 days", "Low", "20-50-25 kg/ha", ["Mungbean Yellow Mosaic Virus", "Cercospora Leaf Spot", "Powdery Mildew"]],
  ["Black Gram (Mash)", "Vigna mungo", "Pulses & Legumes", ["Pakistan", "India", "Myanmar"], "Kharif (Monsoon)", 38, 58, 6.0, 7.5, 24, 35, "75–90 days", "Low", "20-45-20 kg/ha", ["Yellow Mosaic Virus", "Powdery Mildew", "Leaf Crinkle"]],
  ["Kidney Bean", "Phaseolus vulgaris", "Pulses & Legumes", ["Pakistan (Northern Areas)", "Americas", "East Africa"], "Spring / Summer", 45, 65, 6.0, 7.0, 18, 28, "85–110 days", "Moderate", "35-60-40 kg/ha", ["Bean Anthracnose", "Common Bacterial Blight", "Bean Rust"]],
  ["Soybean", "Glycine max", "Pulses & Legumes", ["Americas", "Pakistan (Swat/Sindh)", "East Asia"], "Kharif / Summer", 45, 68, 6.0, 7.0, 20, 32, "100–130 days", "Moderate", "25-60-50 kg/ha", ["Soybean Rust", "Frogeye Leaf Spot", "Charcoal Rot"]],
  ["Peas", "Pisum sativum", "Pulses & Legumes", ["Pakistan (Punjab/KP)", "Europe", "Global Cool"], "Rabi (Winter)", 42, 62, 6.0, 7.5, 10, 22, "70–95 days", "Moderate", "25-50-40 kg/ha", ["Powdery Mildew", "Ascochyta Blight", "Downy Mildew"]],
  ["Cowpea (Lobia)", "Vigna unguiculata", "Pulses & Legumes", ["Pakistan", "West Africa", "Global Warm"], "Kharif (Summer)", 32, 54, 5.5, 7.2, 22, 36, "70–90 days", "Low", "20-45-30 kg/ha", ["Cowpea Aphid-borne Mosaic", "Cercospora Leaf Spot", "Charcoal Rot"]],
  ["Pigeon Pea", "Cajanus cajan", "Pulses & Legumes", ["South Asia", "East Africa", "Caribbean"], "Kharif (Semi-Arid)", 32, 52, 5.5, 7.5, 22, 36, "140–180 days", "Low", "20-50-25 kg/ha", ["Fusarium Wilt", "Sterility Mosaic Disease", "Phytophthora Blight"]],

  // D. Fruits
  ["Mango", "Mangifera indica", "Fruits", ["Pakistan (Multan/Mirpurkhas)", "India", "Global Tropics"], "Perennial Orchard", 42, 62, 5.5, 7.5, 22, 38, "Perennial (Summer harvest)", "Moderate", "400-200-400 g/tree", ["Mango Malformation", "Anthracnose", "Powdery Mildew", "Dieback"]],
  ["Banana", "Musa acuminata", "Fruits", ["Pakistan (Thatta/Sindh)", "Tropics", "Latin America"], "Perennial Tropical", 60, 80, 5.5, 7.0, 22, 35, "11–14 months", "High", "200-60-300 g/plant", ["Panama Wilt (Fusarium)", "Black Sigatoka", "Bunchy Top Virus"]],
  ["Apple", "Malus domestica", "Fruits", ["Pakistan (Swat/Quetta/Murree)", "Temperate Global"], "Perennial Deciduous", 45, 65, 5.8, 7.0, 10, 24, "Perennial (Autumn)", "Moderate", "350-175-350 g/tree", ["Apple Scab", "Fire Blight", "Powdery Mildew", "Cedar Apple Rust"]],
  ["Orange (Kinnow / Sweet Orange)", "Citrus sinensis", "Fruits", ["Pakistan (Sargodha)", "Mediterranean", "Americas"], "Perennial Orchard", 45, 65, 6.0, 7.5, 16, 32, "Perennial (Winter)", "Moderate", "500-250-500 g/tree", ["Citrus Canker", "Citrus Greening (HLB)", "Gummosis"]],
  ["Lemon", "Citrus limon", "Fruits", ["Pakistan", "Mediterranean", "California"], "Perennial Orchard", 42, 62, 6.0, 7.5, 16, 30, "Perennial Year-round", "Moderate", "400-200-400 g/tree", ["Citrus Canker", "Anthracnose", "Alternaria Brown Spot"]],
  ["Grapes", "Vitis vinifera", "Fruits", ["Pakistan (Quetta/Chakwal)", "Mediterranean", "Global"], "Perennial Vine", 38, 56, 6.0, 7.5, 16, 32, "Perennial (Summer)", "Low", "100-60-120 kg/ha", ["Downy Mildew", "Powdery Mildew", "Botrytis Bunch Rot"]],
  ["Guava", "Psidium guajava", "Fruits", ["Pakistan (Sheikhupura/Larkana)", "Subtropics"], "Perennial Orchard", 42, 62, 5.5, 7.8, 20, 34, "Perennial (2 flushes)", "Moderate", "300-150-300 g/tree", ["Guava Wilt", "Anthracnose", "Fruit Canker"]],
  ["Papaya", "Carica papaya", "Fruits", ["Pakistan (Malir/Sindh)", "Tropics Global"], "Perennial / Annual", 50, 70, 6.0, 7.0, 22, 34, "9–11 months", "Moderate", "200-200-250 g/plant", ["Papaya Ringspot Virus", "Powdery Mildew", "Collar Rot"]],
  ["Pomegranate", "Punica granatum", "Fruits", ["Pakistan (Loralai/Mastung)", "Iran", "Mediterranean"], "Perennial Semi-Arid", 32, 52, 6.0, 8.0, 18, 36, "Perennial (Autumn)", "Low", "300-150-300 g/tree", ["Bacterial Blight", "Cercospora Fruit Spot", "Wilt"]],
  ["Watermelon", "Citrullus lanatus", "Fruits", ["Pakistan (Riverine Beds)", "Global Warm"], "Summer / Spring", 42, 62, 6.0, 7.2, 22, 35, "75–95 days", "Moderate", "100-60-80 kg/ha", ["Fusarium Wilt", "Downy Mildew", "Anthracnose"]],
  ["Muskmelon", "Cucumis melo", "Fruits", ["Pakistan", "Central Asia", "Global Warm"], "Summer / Spring", 40, 60, 6.0, 7.5, 22, 34, "75–90 days", "Moderate", "90-60-80 kg/ha", ["Powdery Mildew", "Alternaria Leaf Blight", "Gummy Stem Blight"]],
  ["Strawberry", "Fragaria × ananassa", "Fruits", ["Pakistan (Swat/Islamabad)", "Global Temperate"], "Winter / Spring", 52, 70, 5.5, 6.5, 12, 24, "60–90 days", "High", "90-60-110 kg/ha", ["Grey Mold (Botrytis)", "Anthracnose", "Leaf Scorch"]],
  ["Dates", "Phoenix dactylifera", "Fruits", ["Pakistan (Khairpur/Turbat)", "MENA", "California"], "Perennial Arid Palm", 25, 45, 7.0, 8.5, 25, 45, "Perennial (Summer)", "Low", "800-400-800 g/palm", ["Bayoud Disease", "Black Scorch", "Graphiola Leaf Spot"]],
  ["Peach", "Prunus persica", "Fruits", ["Pakistan (Swat/Peshawar)", "Temperate Global"], "Perennial Deciduous", 42, 62, 6.0, 7.0, 12, 28, "Perennial (Summer)", "Moderate", "300-150-300 g/tree", ["Peach Leaf Curl", "Brown Rot", "Shot Hole Disease"]],
  ["Plum", "Prunus domestica", "Fruits", ["Pakistan (Swat/Quetta)", "Europe", "USA"], "Perennial Deciduous", 44, 64, 5.8, 7.2, 12, 26, "Perennial (Summer)", "Moderate", "300-150-300 g/tree", ["Plum Pockets", "Brown Rot", "Bacterial Canker"]],
  ["Apricot", "Prunus armeniaca", "Fruits", ["Pakistan (Gilgit-Baltistan/Quetta)", "Central Asia"], "Perennial Highland", 38, 58, 6.0, 7.8, 10, 26, "Perennial (Summer)", "Low", "250-125-250 g/tree", ["Shot Hole", "Brown Rot", "Cytospora Canker"]],
  ["Pear", "Pyrus communis", "Fruits", ["Pakistan (Northern Valleys)", "Temperate Global"], "Perennial Deciduous", 45, 65, 6.0, 7.2, 10, 25, "Perennial (Late Summer)", "Moderate", "300-150-300 g/tree", ["Fire Blight", "Pear Scab", "Fabraea Leaf Spot"]],
  ["Coconut", "Cocos nucifera", "Fruits", ["Pakistan (Coastal Sindh)", "Coastal Tropics"], "Perennial Tropical", 50, 72, 5.5, 8.0, 24, 34, "Perennial Year-round", "High", "500-320-1200 g/palm", ["Bud Rot", "Lethal Yellowing", "Stem Bleeding"]],
  ["Avocado", "Persea americana", "Fruits", ["Americas", "Mediterranean", "Subtropics"], "Perennial Orchard", 42, 58, 6.0, 7.0, 16, 28, "Perennial", "Moderate", "400-200-400 g/tree", ["Phytophthora Root Rot", "Anthracnose", "Laurel Wilt"]],
  ["Pineapple", "Ananas comosus", "Fruits", ["Tropics", "SE Asia", "Latin America"], "Perennial Tropical", 45, 65, 4.5, 5.8, 22, 32, "14–18 months", "Moderate", "12-4-12 g/plant", ["Heart Rot", "Mealybug Wilt", "Fusariosis"]],
  ["Lychee", "Litchi chinensis", "Fruits", ["Pakistan (Khanpur/Haripur)", "South China", "India"], "Perennial Subtropical", 52, 70, 5.5, 6.8, 18, 32, "Perennial (Summer)", "High", "400-200-400 g/tree", ["Anthracnose", "Downy Blight", "Algal Leaf Spot"]],

  // E. Vegetables
  ["Tomato", "Solanum lycopersicum", "Vegetables", ["Pakistan", "Global"], "Spring / Autumn", 45, 65, 6.0, 6.8, 18, 29, "70–90 days", "Moderate", "120-80-140 kg/ha", ["Early Blight", "Late Blight", "Tomato Leaf Curl Virus", "Septoria Leaf Spot"]],
  ["Potato", "Solanum tuberosum", "Vegetables", ["Pakistan (Okara/Sahiwal)", "Global Temperate"], "Autumn / Spring", 50, 70, 5.2, 6.5, 14, 24, "90–120 days", "Moderate", "180-100-150 kg/ha", ["Late Blight", "Early Blight", "Black Scurf", "Potato Virus Y"]],
  ["Onion", "Allium cepa", "Vegetables", ["Pakistan (Sindh/Balochistan)", "Global"], "Rabi / Kharif", 42, 62, 6.0, 7.2, 14, 28, "110–140 days", "Moderate", "100-60-80 kg/ha", ["Purple Blotch", "Downy Mildew", "Stemphylium Blight"]],
  ["Garlic", "Allium sativum", "Vegetables", ["Pakistan (G1/NARC)", "Asia", "Mediterranean"], "Rabi (Winter)", 42, 60, 6.0, 7.2, 12, 24, "140–170 days", "Moderate", "100-60-80 kg/ha", ["Purple Blotch", "White Rot", "Rust"]],
  ["Carrot", "Daucus carota", "Vegetables", ["Pakistan", "Global Temperate"], "Rabi / Cool", 45, 65, 6.0, 7.0, 12, 24, "75–95 days", "Moderate", "80-60-100 kg/ha", ["Alternaria Leaf Blight", "Powdery Mildew", "Cavity Spot"]],
  ["Radish", "Raphanus sativus", "Vegetables", ["Pakistan", "Global"], "Autumn / Winter", 48, 68, 6.0, 7.2, 10, 22, "30–50 days", "Moderate", "60-40-40 kg/ha", ["Alternaria Blight", "White Rust", "Downy Mildew"]],
  ["Spinach", "Spinacia oleracea", "Vegetables", ["Pakistan", "Global Temperate"], "Rabi (Winter)", 50, 70, 6.2, 7.5, 8, 20, "40–55 days", "Moderate", "90-45-45 kg/ha", ["Downy Mildew", "White Rust", "Leaf Spot"]],
  ["Cabbage", "Brassica oleracea var. capitata", "Vegetables", ["Pakistan", "Global"], "Rabi (Winter)", 50, 72, 6.0, 7.2, 12, 22, "80–110 days", "High", "120-70-80 kg/ha", ["Black Rot", "Clubroot", "Downy Mildew"]],
  ["Cauliflower", "Brassica oleracea var. botrytis", "Vegetables", ["Pakistan", "South Asia", "Europe"], "Autumn / Winter", 52, 72, 6.0, 7.2, 12, 22, "75–105 days", "High", "130-70-80 kg/ha", ["Alternaria Leaf Spot", "Black Rot", "Downy Mildew"]],
  ["Broccoli", "Brassica oleracea var. italica", "Vegetables", ["Global Cool", "Pakistan (Peri-urban)"], "Winter / Cool", 52, 72, 6.0, 7.0, 12, 22, "70–95 days", "High", "130-70-90 kg/ha", ["Downy Mildew", "Black Rot", "Alternaria Head Rot"]],
  ["Eggplant (Brinjal)", "Solanum melongena", "Vegetables", ["Pakistan", "South Asia", "Mediterranean"], "Spring / Kharif", 45, 65, 5.8, 7.0, 22, 34, "80–110 days", "Moderate", "110-65-85 kg/ha", ["Phomopsis Blight", "Bacterial Wilt", "Little Leaf Phytoplasma"]],
  ["Okra (Bhindi)", "Abelmoschus esculentus", "Vegetables", ["Pakistan", "South Asia", "Africa"], "Spring / Summer", 42, 62, 6.0, 7.5, 24, 36, "55–70 days", "Moderate", "90-50-50 kg/ha", ["Yellow Vein Mosaic Virus", "Powdery Mildew", "Cercospora Leaf Spot"]],
  ["Cucumber", "Cucumis sativus", "Vegetables", ["Pakistan", "Global"], "Spring / Greenhouse", 52, 72, 6.0, 7.0, 20, 30, "50–65 days", "High", "100-60-90 kg/ha", ["Downy Mildew", "Powdery Mildew", "Angular Leaf Spot"]],
  ["Pumpkin", "Cucurbita moschata", "Vegetables", ["Pakistan", "Americas", "Global"], "Summer / Kharif", 42, 62, 6.0, 7.2, 20, 32, "95–120 days", "Moderate", "80-50-70 kg/ha", ["Powdery Mildew", "Downy Mildew", "Squash Mosaic Virus"]],
  ["Bitter Gourd (Karela)", "Momordica charantia", "Vegetables", ["Pakistan", "South Asia", "SE Asia"], "Spring / Summer", 45, 65, 6.0, 7.2, 24, 35, "60–75 days", "Moderate", "80-50-50 kg/ha", ["Downy Mildew", "Powdery Mildew", "Fusarium Wilt"]],
  ["Bottle Gourd (Lauki)", "Lagenaria siceraria", "Vegetables", ["Pakistan", "India", "Tropics"], "Spring / Summer", 45, 65, 6.0, 7.5, 22, 35, "60–80 days", "Moderate", "80-40-40 kg/ha", ["Powdery Mildew", "Anthracnose", "Downy Mildew"]],
  ["Green Chilli", "Capsicum annuum", "Vegetables", ["Pakistan (Kunri/Sindh)", "Global Warm"], "Spring / Kharif", 45, 65, 6.0, 7.2, 20, 34, "75–100 days", "Moderate", "110-60-80 kg/ha", ["Chilli Leaf Curl Virus", "Anthracnose (Dieback)", "Phytophthora Blight"]],
  ["Bell Pepper", "Capsicum annuum (Grossum)", "Vegetables", ["Global Greenhouse", "Pakistan"], "Spring / Protected", 50, 70, 6.0, 6.8, 18, 28, "75–95 days", "Moderate", "120-70-110 kg/ha", ["Bacterial Leaf Spot", "Powdery Mildew", "Blossom End Rot"]],
  ["Lettuce", "Lactuca sativa", "Vegetables", ["Global Cool", "Hydroponics"], "Winter / Cool", 55, 75, 6.0, 7.0, 10, 20, "45–65 days", "High", "80-40-60 kg/ha", ["Downy Mildew", "Bottom Rot", "Lettuce Mosaic Virus"]],
  ["Turnip", "Brassica rapa subsp. rapa", "Vegetables", ["Pakistan", "Temperate Global"], "Rabi (Winter)", 48, 68, 6.0, 7.2, 10, 22, "45–65 days", "Moderate", "70-45-45 kg/ha", ["Clubroot", "White Rust", "Alternaria Leaf Spot"]],
  ["Sweet Potato", "Ipomoea batatas", "Vegetables", ["Global Warm", "Pakistan", "Sub-Saharan Africa"], "Summer / Tropical", 40, 60, 5.5, 6.8, 22, 32, "100–130 days", "Moderate", "50-60-120 kg/ha", ["Sweet Potato Feathery Mottle", "Fusarium Wilt", "Scurf"]],
  ["Pea Pod / Snap Pea", "Pisum sativum var. macrocarpon", "Vegetables", ["Global Cool", "Highlands"], "Winter / Spring", 45, 65, 6.0, 7.2, 10, 22, "60–75 days", "Moderate", "30-60-45 kg/ha", ["Powdery Mildew", "Fusarium Wilt"]],

  // F. Oilseed Crops
  ["Mustard (Sarson)", "Brassica juncea", "Oilseed Crops", ["Pakistan (Punjab/Sindh)", "South Asia"], "Rabi (Winter)", 35, 55, 6.0, 7.8, 12, 25, "110–135 days", "Low", "90-45-30 kg/ha", ["Alternaria Blight", "White Rust", "Sclerotinia Stem Rot"]],
  ["Sunflower", "Helianthus annuus", "Oilseed Crops", ["Pakistan (Sindh/Punjab)", "Europe", "Americas"], "Spring / Autumn", 38, 58, 6.0, 7.8, 18, 30, "95–115 days", "Low", "90-60-45 kg/ha", ["Charcoal Rot", "Downy Mildew", "Alternaria Leaf Blight"]],
  ["Sesame (Til)", "Sesamum indicum", "Oilseed Crops", ["Pakistan (Punjab)", "Africa", "India"], "Kharif (Summer)", 28, 48, 5.8, 7.5, 25, 38, "85–105 days", "Low", "50-30-20 kg/ha", ["Phyllody", "Charcoal Rot", "Cercospora Leaf Spot"]],
  ["Groundnut (Peanut)", "Arachis hypogaea", "Oilseed Crops", ["Pakistan (Chakwal/Potohar)", "Global Warm"], "Kharif (Rainfed)", 35, 55, 5.8, 7.0, 24, 34, "110–135 days", "Low", "25-60-40 kg/ha", ["Tikka Leaf Spot (Early/Late)", "Rust", "Collar Rot"]],
  ["Canola", "Brassica napus", "Oilseed Crops", ["Pakistan", "Canada", "Australia"], "Rabi (Winter)", 38, 58, 6.0, 7.5, 10, 24, "130–155 days", "Low", "100-50-40 kg/ha", ["Blackleg", "Sclerotinia Stem Rot", "Alternaria Black Spot"]],
  ["Flaxseed (Linseed)", "Linum usitatissimum", "Oilseed Crops", ["Pakistan", "Canada", "Eurasia"], "Rabi / Cool", 35, 55, 6.0, 7.2, 12, 24, "110–130 days", "Low", "60-30-20 kg/ha", ["Fusarium Wilt", "Pasmo", "Rust"]],
  ["Castor", "Ricinus communis", "Oilseed Crops", ["Pakistan (Arid Sindh)", "India", "Brazil"], "Kharif (Dryland)", 28, 48, 6.0, 8.0, 22, 38, "140–170 days", "Low", "60-40-20 kg/ha", ["Grey Mold", "Fusarium Wilt", "Alternaria Blight"]],

  // G. Spices and Medicinal Crops
  ["Turmeric", "Curcuma longa", "Spices & Medicinal", ["Pakistan (Kasur)", "India", "SE Asia"], "Kharif (Humid Warm)", 55, 75, 5.5, 7.0, 22, 34, "240–270 days", "High", "120-60-120 kg/ha", ["Rhizome Rot", "Leaf Blotch", "Leaf Spot (Colletotrichum)"]],
  ["Ginger", "Zingiber officinale", "Spices & Medicinal", ["Pakistan (Soan Valley/Sindh)", "South & SE Asia"], "Spring / Monsoon", 58, 78, 5.5, 6.8, 20, 32, "220–260 days", "High", "100-50-100 kg/ha", ["Soft Rot (Pythium)", "Bacterial Wilt", "Leaf Spot"]],
  ["Cumin (Zeera)", "Cuminum cyminum", "Spices & Medicinal", ["Pakistan (Balochistan)", "India", "Iran"], "Rabi (Dry Cool)", 26, 44, 6.8, 8.2, 15, 28, "105–120 days", "Low", "40-25-20 kg/ha", ["Alternaria Blight", "Powdery Mildew", "Fusarium Wilt"]],
  ["Coriander", "Coriandrum sativum", "Spices & Medicinal", ["Pakistan", "Mediterranean", "Global"], "Rabi (Winter)", 38, 58, 6.0, 7.8, 12, 26, "90–115 days", "Low", "50-30-25 kg/ha", ["Stem Gall", "Powdery Mildew", "Alternaria Blight"]],
  ["Fennel (Saunf)", "Foeniculum vulgare", "Spices & Medicinal", ["Pakistan", "Mediterranean", "India"], "Rabi (Winter)", 35, 55, 6.2, 7.8, 14, 26, "140–170 days", "Low", "70-40-30 kg/ha", ["Ramularia Blight", "Powdery Mildew", "Sugary Disease"]],
  ["Fenugreek (Methi)", "Trigonella foenum-graecum", "Spices & Medicinal", ["Pakistan", "India", "North Africa"], "Rabi (Winter)", 35, 55, 6.2, 7.8, 12, 25, "85–110 days", "Low", "25-40-20 kg/ha", ["Powdery Mildew", "Downy Mildew", "Root Rot"]],
  ["Saffron", "Crocus sativus", "Spices & Medicinal", ["Pakistan (Quetta/Swat)", "Iran", "Kashmir"], "Autumn Corm", 28, 45, 6.5, 7.8, 8, 22, "Perennial Corm", "Low", "40-40-60 kg/ha", ["Corm Rot (Fusarium)", "Violet Root Rot"]],
  ["Cardamom", "Elettaria cardamomum", "Spices & Medicinal", ["South Asia Highlands", "Guatemala"], "Perennial Shade", 60, 80, 5.0, 6.5, 16, 28, "Perennial (3 yrs)", "High", "75-75-150 kg/ha", ["Azhukal (Capsule Rot)", "Katte Mosaic Virus", "Clump Rot"]],
  ["Black Pepper", "Piper nigrum", "Spices & Medicinal", ["Malabar Coast", "Vietnam", "Tropics"], "Perennial Vine", 58, 78, 5.5, 6.8, 22, 32, "Perennial (3 yrs)", "High", "100-40-140 g/vine", ["Quick Wilt (Phytophthora)", "Slow Decline", "Anthracnose"]],
  ["Mint (Pudina)", "Mentha spicata", "Spices & Medicinal", ["Pakistan", "Global"], "Spring / Perennial", 55, 75, 6.0, 7.5, 16, 28, "65–85 days", "High", "100-40-60 kg/ha", ["Mint Rust", "Verticillium Wilt", "Powdery Mildew"]],
  ["Basil", "Ocimum basilicum", "Spices & Medicinal", ["Mediterranean", "South Asia", "Global"], "Spring / Summer", 48, 68, 6.0, 7.2, 18, 30, "55–75 days", "Moderate", "80-40-60 kg/ha", ["Basil Downy Mildew", "Fusarium Wilt"]],
  ["Aloe Vera", "Aloe barbadensis miller", "Spices & Medicinal", ["Pakistan (Thar/Cholistan)", "Arid Global"], "Perennial Succulent", 20, 38, 6.5, 8.2, 20, 40, "8–12 months", "Low", "50-30-50 kg/ha", ["Aloe Rust", "Basal Stem Rot", "Alternaria Leaf Spot"]],
  ["Ashwagandha", "Withania somnifera", "Spices & Medicinal", ["Pakistan (Dryland)", "India", "Mediterranean"], "Late Kharif", 25, 44, 6.5, 8.2, 20, 36, "150–170 days", "Low", "30-30-20 kg/ha", ["Leaf Blight", "Seedling Rot"]],
  ["Moringa", "Moringa oleifera", "Spices & Medicinal", ["Pakistan (Punjab/Sindh)", "Tropics"], "Perennial Tree", 28, 48, 6.0, 8.0, 22, 38, "6–8 months (Leaf)", "Low", "40-40-40 kg/ha", ["Twig Canker", "Fruit Rot"]],

  // H. Forage & Tree Nuts (Expanding global coverage)
  ["Alfalfa (Lucerne)", "Medicago sativa", "Forage & Tree Nuts", ["Pakistan", "Global"], "Perennial / Rabi", 42, 62, 6.5, 7.8, 14, 28, "60 days first cut", "Moderate", "20-80-100 kg/ha", ["Verticillium Wilt", "Phytophthora Root Rot", "Common Leaf Spot"]],
  ["Berseem Clover", "Trifolium alexandrinum", "Forage & Tree Nuts", ["Pakistan (Punjab/Sindh)", "Egypt", "Mediterranean"], "Rabi (Winter)", 50, 70, 6.5, 8.0, 12, 25, "55 days first cut", "Moderate", "20-60-30 kg/ha", ["Stem Rot (Sclerotinia)", "Root Rot"]],
  ["Almond", "Prunus dulcis", "Forage & Tree Nuts", ["Pakistan (Balochistan)", "California", "Mediterranean"], "Perennial Orchard", 35, 55, 6.5, 7.8, 14, 30, "Perennial (Summer)", "Moderate", "200-100-200 kg/ha", ["Shot Hole", "Hull Rot", "Anthracnose"]],
  ["Walnut", "Juglans regia", "Forage & Tree Nuts", ["Pakistan (Swat/Dir/Chitral)", "Central Asia", "USA"], "Perennial Highland", 42, 62, 6.0, 7.5, 12, 26, "Perennial (Autumn)", "Moderate", "180-80-150 kg/ha", ["Walnut Blight", "Anthracnose", "Thousand Cankers"]],
  ["Pistachio", "Pistacia vera", "Forage & Tree Nuts", ["Pakistan (Quetta/Zhob)", "Iran", "California"], "Perennial Arid", 24, 42, 7.0, 8.2, 16, 36, "Perennial (Late Summer)", "Low", "120-60-120 kg/ha", ["Alternaria Late Blight", "Verticillium Wilt", "Botryosphaeria Panicle Blight"]],
  ["Olive", "Olea europaea", "Forage & Tree Nuts", ["Pakistan (Potohar Olive Valley)", "Mediterranean"], "Perennial Orchard", 28, 48, 6.5, 8.2, 15, 32, "Perennial (Autumn)", "Low", "100-50-120 kg/ha", ["Peacock Spot", "Verticillium Wilt", "Olive Knot"]],
];

export const GLOBAL_CROP_DATABASE: GlobalCropSpec[] = RAW_GLOBAL_CROPS.map(
  (row, index) => ({
    id: `global-crop-${index + 1}`,
    name: row[0],
    scientificName: row[1],
    category: row[2],
    regions: row[3],
    season: row[4],
    optimalMoistureMin: row[5],
    optimalMoistureMax: row[6],
    optimalPhMin: row[7],
    optimalPhMax: row[8],
    optimalTempMinC: row[9],
    optimalTempMaxC: row[10],
    daysToMaturity: row[11],
    waterRequirement: row[12],
    fertilizerNpk: row[13],
    commonDiseases: row[14],
    isCustom: false,
  })
);
