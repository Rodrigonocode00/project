// Banco de dados de alimentos comuns (valores por 100g)
// Fonte aproximada: TACO (Tabela Brasileira de Composição de Alimentos)
const FOOD_DATABASE = [
    // Frutas
    { name: "Banana", calories: 89, protein: 1.1, carbs: 22.8, fat: 0.3, category: "Frutas" },
    { name: "Maçã", calories: 52, protein: 0.3, carbs: 13.8, fat: 0.2, category: "Frutas" },
    { name: "Laranja", calories: 47, protein: 0.9, carbs: 11.8, fat: 0.1, category: "Frutas" },
    { name: "Manga", calories: 60, protein: 0.8, carbs: 15, fat: 0.4, category: "Frutas" },
    { name: "Mamão", calories: 40, protein: 0.5, carbs: 10.4, fat: 0.1, category: "Frutas" },
    { name: "Abacaxi", calories: 48, protein: 0.9, carbs: 12.3, fat: 0.1, category: "Frutas" },
    { name: "Morango", calories: 30, protein: 0.9, carbs: 6.8, fat: 0.3, category: "Frutas" },
    { name: "Uva", calories: 50, protein: 0.7, carbs: 13.7, fat: 0.2, category: "Frutas" },
    { name: "Melancia", calories: 33, protein: 0.6, carbs: 8.1, fat: 0.1, category: "Frutas" },
    { name: "Abacate", calories: 160, protein: 2, carbs: 8.5, fat: 14.7, category: "Frutas" },
    { name: "Goiaba", calories: 54, protein: 1.1, carbs: 13, fat: 0.4, category: "Frutas" },
    { name: "Pêra", calories: 53, protein: 0.4, carbs: 14, fat: 0.1, category: "Frutas" },

    // Carnes e Proteínas
    { name: "Frango grelhado (peito)", calories: 165, protein: 31, carbs: 0, fat: 3.6, category: "Carnes" },
    { name: "Carne bovina (patinho)", calories: 219, protein: 35.9, carbs: 0, fat: 7.3, category: "Carnes" },
    { name: "Carne bovina (alcatra)", calories: 177, protein: 30, carbs: 0, fat: 6, category: "Carnes" },
    { name: "Carne moída", calories: 212, protein: 26.3, carbs: 0, fat: 11.2, category: "Carnes" },
    { name: "Carne suína (lombo)", calories: 210, protein: 29, carbs: 0, fat: 10, category: "Carnes" },
    { name: "Peixe (tilápia)", calories: 96, protein: 20.1, carbs: 0, fat: 1.7, category: "Carnes" },
    { name: "Salmão", calories: 208, protein: 20, carbs: 0, fat: 13.4, category: "Carnes" },
    { name: "Atum em lata", calories: 116, protein: 25.5, carbs: 0, fat: 0.8, category: "Carnes" },
    { name: "Ovo cozido", calories: 155, protein: 13, carbs: 1.1, fat: 11, category: "Carnes" },
    { name: "Ovo frito", calories: 196, protein: 13.6, carbs: 0.8, fat: 15, category: "Carnes" },
    { name: "Linguiça calabresa", calories: 296, protein: 16, carbs: 2.5, fat: 25, category: "Carnes" },

    // Grãos e Cereais
    { name: "Arroz branco cozido", calories: 128, protein: 2.5, carbs: 28, fat: 0.2, category: "Grãos" },
    { name: "Arroz integral cozido", calories: 124, protein: 2.6, carbs: 25.8, fat: 1, category: "Grãos" },
    { name: "Feijão preto cozido", calories: 77, protein: 4.5, carbs: 14, fat: 0.5, category: "Grãos" },
    { name: "Feijão carioca cozido", calories: 76, protein: 4.8, carbs: 13.6, fat: 0.5, category: "Grãos" },
    { name: "Lentilha cozida", calories: 93, protein: 6.3, carbs: 16.3, fat: 0.4, category: "Grãos" },
    { name: "Grão de bico cozido", calories: 121, protein: 6.3, carbs: 18.3, fat: 2.6, category: "Grãos" },
    { name: "Aveia em flocos", calories: 394, protein: 13.9, carbs: 66.6, fat: 8.5, category: "Grãos" },
    { name: "Granola", calories: 421, protein: 10, carbs: 63.6, fat: 15.6, category: "Grãos" },
    { name: "Milho cozido", calories: 96, protein: 3.2, carbs: 19, fat: 1.4, category: "Grãos" },

    // Pães e Massas
    { name: "Pão francês", calories: 300, protein: 8, carbs: 58.6, fat: 3.1, category: "Pães" },
    { name: "Pão integral", calories: 246, protein: 13, carbs: 41.3, fat: 4.2, category: "Pães" },
    { name: "Pão de forma", calories: 253, protein: 7.9, carbs: 49.9, fat: 2.5, category: "Pães" },
    { name: "Torrada", calories: 360, protein: 10, carbs: 72, fat: 3, category: "Pães" },
    { name: "Macarrão cozido", calories: 102, protein: 3.4, carbs: 19.9, fat: 1.2, category: "Pães" },
    { name: "Macarrão integral cozido", calories: 111, protein: 4.7, carbs: 21.6, fat: 0.9, category: "Pães" },
    { name: "Tapioca (goma)", calories: 340, protein: 0.5, carbs: 84.5, fat: 0.1, category: "Pães" },
    { name: "Cuscuz de milho", calories: 113, protein: 2.5, carbs: 24.5, fat: 0.5, category: "Pães" },

    // Laticínios
    { name: "Leite integral", calories: 61, protein: 3.2, carbs: 4.7, fat: 3.3, category: "Laticínios" },
    { name: "Leite desnatado", calories: 35, protein: 3.4, carbs: 5, fat: 0.1, category: "Laticínios" },
    { name: "Iogurte natural", calories: 51, protein: 4.1, carbs: 6.1, fat: 0.9, category: "Laticínios" },
    { name: "Iogurte grego", calories: 90, protein: 8.7, carbs: 5, fat: 3.2, category: "Laticínios" },
    { name: "Queijo mussarela", calories: 330, protein: 22.6, carbs: 3.5, fat: 25.2, category: "Laticínios" },
    { name: "Queijo minas frescal", calories: 264, protein: 17.4, carbs: 3.2, fat: 20.2, category: "Laticínios" },
    { name: "Queijo cottage", calories: 98, protein: 11.1, carbs: 3.4, fat: 4.3, category: "Laticínios" },
    { name: "Requeijão", calories: 257, protein: 7.5, carbs: 2.6, fat: 24.5, category: "Laticínios" },
    { name: "Manteiga", calories: 717, protein: 0.9, carbs: 0.1, fat: 81.1, category: "Laticínios" },

    // Vegetais e Legumes
    { name: "Alface", calories: 11, protein: 1.3, carbs: 1.7, fat: 0.2, category: "Vegetais" },
    { name: "Tomate", calories: 15, protein: 1.1, carbs: 3.1, fat: 0.2, category: "Vegetais" },
    { name: "Cenoura", calories: 34, protein: 1.3, carbs: 7.7, fat: 0.2, category: "Vegetais" },
    { name: "Batata cozida", calories: 52, protein: 1.2, carbs: 11.9, fat: 0.1, category: "Vegetais" },
    { name: "Batata doce cozida", calories: 77, protein: 0.6, carbs: 18.4, fat: 0.1, category: "Vegetais" },
    { name: "Mandioca cozida", calories: 125, protein: 0.6, carbs: 30.1, fat: 0.3, category: "Vegetais" },
    { name: "Brócolis cozido", calories: 25, protein: 2.1, carbs: 4, fat: 0.3, category: "Vegetais" },
    { name: "Abobrinha", calories: 15, protein: 1.1, carbs: 3, fat: 0.1, category: "Vegetais" },
    { name: "Cebola", calories: 39, protein: 1.7, carbs: 8.9, fat: 0.1, category: "Vegetais" },
    { name: "Pepino", calories: 10, protein: 0.7, carbs: 2, fat: 0.1, category: "Vegetais" },
    { name: "Beterraba cozida", calories: 49, protein: 1.2, carbs: 11, fat: 0.1, category: "Vegetais" },
    { name: "Espinafre", calories: 16, protein: 2.6, carbs: 2.4, fat: 0.2, category: "Vegetais" },

    // Bebidas
    { name: "Café (sem açúcar)", calories: 2, protein: 0.3, carbs: 0, fat: 0, category: "Bebidas" },
    { name: "Suco de laranja natural", calories: 45, protein: 0.7, carbs: 10.4, fat: 0.2, category: "Bebidas" },
    { name: "Suco de uva integral", calories: 56, protein: 0.4, carbs: 14, fat: 0.1, category: "Bebidas" },
    { name: "Refrigerante cola", calories: 42, protein: 0, carbs: 10.6, fat: 0, category: "Bebidas" },
    { name: "Água de coco", calories: 22, protein: 0, carbs: 5.3, fat: 0, category: "Bebidas" },
    { name: "Cerveja", calories: 43, protein: 0.5, carbs: 3.6, fat: 0, category: "Bebidas" },
    { name: "Vinho tinto", calories: 85, protein: 0.1, carbs: 2.6, fat: 0, category: "Bebidas" },

    // Oleaginosas e Sementes
    { name: "Castanha do Pará", calories: 643, protein: 14.5, carbs: 12.3, fat: 63.5, category: "Oleaginosas" },
    { name: "Amendoim torrado", calories: 544, protein: 27.2, carbs: 20.3, fat: 43.9, category: "Oleaginosas" },
    { name: "Pasta de amendoim", calories: 593, protein: 22.5, carbs: 22.3, fat: 46, category: "Oleaginosas" },
    { name: "Castanha de caju", calories: 570, protein: 18.2, carbs: 29.1, fat: 42.6, category: "Oleaginosas" },
    { name: "Nozes", calories: 620, protein: 14, carbs: 18.3, fat: 59, category: "Oleaginosas" },
    { name: "Chia (semente)", calories: 486, protein: 16.5, carbs: 42.1, fat: 30.7, category: "Oleaginosas" },
    { name: "Linhaça", calories: 495, protein: 14.1, carbs: 43.3, fat: 32.3, category: "Oleaginosas" },

    // Doces e Snacks
    { name: "Chocolate ao leite", calories: 539, protein: 6.6, carbs: 58.3, fat: 31.8, category: "Doces" },
    { name: "Chocolate amargo 70%", calories: 479, protein: 8, carbs: 37, fat: 33, category: "Doces" },
    { name: "Açaí (polpa pura)", calories: 58, protein: 0.8, carbs: 6.2, fat: 3.9, category: "Doces" },
    { name: "Sorvete de creme", calories: 207, protein: 3.5, carbs: 24, fat: 11, category: "Doces" },
    { name: "Bolo de chocolate", calories: 350, protein: 5, carbs: 50, fat: 15, category: "Doces" },
    { name: "Brigadeiro", calories: 375, protein: 5, carbs: 57, fat: 14, category: "Doces" },
    { name: "Pudim de leite", calories: 180, protein: 4, carbs: 30, fat: 5, category: "Doces" },
    { name: "Paçoca", calories: 470, protein: 14, carbs: 53, fat: 23, category: "Doces" },
    { name: "Biscoito cream cracker", calories: 432, protein: 9.8, carbs: 68, fat: 14.4, category: "Doces" },

    // Pratos prontos comuns
    { name: "Arroz com feijão (porção)", calories: 105, protein: 3.6, carbs: 20.5, fat: 0.5, category: "Pratos" },
    { name: "Feijoada (concha)", calories: 168, protein: 10, carbs: 9, fat: 10, category: "Pratos" },
    { name: "Coxinha (unidade ~100g)", calories: 263, protein: 9, carbs: 26, fat: 14, category: "Pratos" },
    { name: "Pão de queijo (unidade ~30g)", calories: 95, protein: 2.5, carbs: 11, fat: 4.5, category: "Pratos" },
    { name: "Hambúrguer (unidade)", calories: 295, protein: 17, carbs: 24, fat: 14, category: "Pratos" },
    { name: "Pizza (fatia margherita)", calories: 272, protein: 12, carbs: 33, fat: 10, category: "Pratos" },
    { name: "Empada (unidade ~80g)", calories: 230, protein: 6, carbs: 20, fat: 14, category: "Pratos" },
    { name: "Pastel frito (unidade)", calories: 310, protein: 8, carbs: 30, fat: 18, category: "Pratos" },
    { name: "Açaí na tigela (200ml)", calories: 250, protein: 3, carbs: 44, fat: 8, category: "Pratos" },
    { name: "Whey Protein (1 scoop 30g)", calories: 120, protein: 24, carbs: 3, fat: 1.5, category: "Suplementos" },

    // Óleos e Gorduras
    { name: "Azeite de oliva", calories: 884, protein: 0, carbs: 0, fat: 100, category: "Óleos" },
    { name: "Óleo de coco", calories: 862, protein: 0, carbs: 0, fat: 100, category: "Óleos" },
    { name: "Mel", calories: 304, protein: 0.3, carbs: 82.4, fat: 0, category: "Óleos" },
    { name: "Açúcar refinado", calories: 387, protein: 0, carbs: 99.5, fat: 0, category: "Óleos" },
];
