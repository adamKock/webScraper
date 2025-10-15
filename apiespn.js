const axios = require('axios');
const fs = require('fs');

const BASE_URL = 'https://site.web.api.espn.com/apis/common/v3/sports/golf/pga/statistics/byathlete';

// Enhanced stats mapping with types and formatting
const STATS_MAPPING = {
  general: [
    { key: 'earnings', type: 'currency', format: val => `$${parseFloat(val).toLocaleString()}` },
    { key: 'points', type: 'number' },
    { key: 'events', type: 'number' },
    { key: 'rounds', type: 'number' },
    { key: 'cuts_made', type: 'number' },
    { key: 'top_10', type: 'number' },
    { key: 'wins', type: 'number' },
    { key: 'scoring_avg', type: 'float', precision: 2 },
    { key: 'driving_distance', type: 'float', precision: 1, suffix: 'yds' },
    { key: 'driving_accuracy', type: 'float', precision: 1, suffix: '%' },
    { key: 'gir', type: 'float', precision: 1, suffix: '%' },
    { key: 'putts_per_round', type: 'float', precision: 2 },
    { key: 'sand_saves', type: 'float', precision: 1, suffix: '%' },
    { key: 'scrambling', type: 'float', precision: 1, suffix: '%' },
    { key: 'birdies_per_round', type: 'float', precision: 2 }
  ]
};

async function getAllGolfStats() {
  try {
    let allPlayers = [];
    let page = 1;
    const limit = 100;
    let totalPages = 1;

    do {
      console.log(`Fetching page ${page}/${totalPages}...`);
      const response = await axios.get(BASE_URL, {
        params: {
          region: 'uk',
          lang: 'en',
          contentorigin: 'espn',
          isqualified: true,
          limit,
          sort: 'general.cutsMade:desc',
          season: 2025,
          page
        },
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Referer': 'https://www.espn.co.uk/'
        }
      });

      totalPages = response.data.pageCount || Math.ceil(response.data.athletes.length / limit);

      // Process each athlete's data
      const processedPlayers = response.data.athletes.map(athlete => {
        const player = {
          id: athlete.athlete.id,
          name: athlete.athlete.displayName,
          shortName: athlete.athlete.shortName,
          age: athlete.athlete.age,
          country: athlete.athlete.flag?.alt || '',
          headshot: athlete.athlete.headshot?.href || '',
          lastTournament: athlete.lastTournament?.name || ''
        };

        // Process statistics
        athlete.categories.forEach(category => {
          const statsConfig = STATS_MAPPING[category.name] || [];
          const statsArray = category.totals || category.values || [];

          statsArray.forEach((value, index) => {
            if (value === null || typeof value === 'object') return;

            const config = statsConfig[index] || { key: `${category.name}_stat_${index}` };
            const formattedValue = formatStat(value, config);

            // Store both raw and formatted values
            player[config.key] = value;
            player[`${config.key}_formatted`] = formattedValue;
          });
        });

        // Calculate additional metrics
        if (player.events && player.cuts_made) {
          player.cut_percentage = (player.cuts_made / player.events * 100).toFixed(1);
          player.cut_percentage_formatted = `${player.cut_percentage}%`;
        }

        return player;
      });

      allPlayers = [...allPlayers, ...processedPlayers];
      page++;
      await new Promise(resolve => setTimeout(resolve, 500));
    } while (page <= totalPages);

    return allPlayers;
  } catch (error) {
    console.error('Error in getAllGolfStats:', error.message);
    return [];
  }
}

function formatStat(value, config) {
  if (value === null || value === undefined) return 'N/A';

  const numValue = parseFloat(value);
  if (isNaN(numValue)) return value;

  switch (config.type) {
    case 'currency':
      return `$${numValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    case 'float':
      return numValue.toFixed(config.precision || 1) + (config.suffix || '');
    case 'number':
      return Math.round(numValue).toLocaleString();
    default:
      return value;
  }
}

// Analysis functions
function analyzePlayers(players) {
  // Top 10 by cuts made percentage (min 15 events)
  const byCutPercentage = [...players]
    .filter(p => p.events >= 14)
    .sort((a, b) => b.cut_percentage - a.cut_percentage)
    .slice(0, 10);

  // Top 10 scorers (min 30 rounds)
  const byScoring = [...players]
    .filter(p => p.rounds >= 30)
    .sort((a, b) => a.scoring_avg - b.scoring_avg)
    .slice(0, 10);

  // Most consistent (high cuts made + top 10s)
  const mostConsistent = [...players]
    .sort((a, b) => (b.cuts_made + b.top_10) - (a.cuts_made + a.top_10))
    .slice(0, 10);

  return {
    byCutPercentage,
    byScoring,
    mostConsistent,
    totalPlayers: players.length
  };
}

// Main execution
getAllGolfStats().then(players => {
  if (players.length === 0) {
    console.log('No players were fetched');
    return;
  }

  const result = {
    metadata: {
      timestamp: new Date().toISOString(),
      source: 'ESPN API',
      season: 2025,
      count: players.length
    },
    players,
    analysis: analyzePlayers(players)
  };

  fs.writeFileSync('espn-golf-stats-enhanced.json', JSON.stringify(result, null, 2));
  console.log(`Data saved for ${players.length} players`);

  // Display sample analysis
  console.log('\nTop 10 by Cut Percentage:');
  result.analysis.byCutPercentage.forEach((p, i) => {
    console.log(`${i + 1}. ${p.name}: ${p.cut_percentage_formatted} (${p.cuts_made}/${p.events})`);
  });

  console.log('\nTop 10 Scorers:');
  result.analysis.byScoring.forEach((p, i) => {
    console.log(`${i + 1}. ${p.name}: ${p.scoring_avg_formatted}`);
  });
});