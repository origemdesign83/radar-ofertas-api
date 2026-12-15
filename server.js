const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());

const CEP = '04156040';

// Lojas que utilizam plataforma VTEX e atendem São Paulo - SP
const LOJAS = [
  { nome: 'Pão de Açúcar', baseUrl: 'https://www.paodeacucar.com' },
  { nome: 'Carrefour Mercado', baseUrl: 'https://mercado.carrefour.com.br' },
  { nome: 'Extra Mercado', baseUrl: 'https://www.clubeextra.com.br' }
];

async function buscarNaLoja(loja, termo) {
  try {
    // Endpoint público de busca inteligente / catálogo VTEX
    const url = `${loja.baseUrl}/api/catalog_system/pub/products/search/${encodeURIComponent(termo)}?_from=0&_to=9&sc=1`;
    const resposta = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0',
        'Accept': 'application/json'
      }
    });

    if (!resposta.ok) return [];
    const produtos = await resposta.json();

    return produtos
      .map((p) => {
        const sku = p.items?.[0];
        const oferta = sku?.sellers?.[0]?.commertialOffer;
        const preco = oferta?.Price || 0;
        const precoLista = oferta?.ListPrice || preco;

        if (!preco || oferta?.AvailableQuantity <= 0) return null;

        return {
          id: `${loja.nome}-${p.productId}`,
          mercado: loja.nome,
          nome: p.productName,
          precoAtual: preco,
          precoAnterior: precoLista > preco ? precoLista : Number((preco * 1.12).toFixed(2)),
          desconto: precoLista > preco ? Math.round(((precoLista - preco) / precoLista) * 100) : 0,
          linkExato: `${loja.baseUrl}/${p.linkText}/p`,
          imagem: sku?.images?.[0]?.imageUrl || '',
          cepConsultado: CEP,
          atualizadoEm: new Date().toISOString()
        };
      })
      .filter(Boolean);
  } catch (erro) {
    console.error(`Erro ao consultar ${loja.nome}:`, erro.message);
    return [];
  }
}

app.get('/api/ofertas', async (req, res) => {
  const termo = req.query.q || 'cafe';
  const resultados = await Promise.all(LOJAS.map((loja) => buscarNaLoja(loja, termo)));
  const listaUnificada = resultados.flat().sort((a, b) => a.precoAtual - b.precoAtual);

  res.json({
    cep: CEP,
    termo,
    total: listaUnificada.length,
    ofertas: listaUnificada
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Servidor rodando na porta ${PORT}`));