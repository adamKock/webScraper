const fs = require('fs');
// Load both JSON files
const golfData1 = JSON.parse(fs.readFileSync('2024Stats.json'));
const golfData2 = JSON.parse(fs.readFileSync('2025Stats.json'));

// Combine arrays
const combinedData = [...golfData1, ...golfData2];

// Save result
fs.writeFileSync('combined-golf-stats.json', JSON.stringify(combinedData, null, 2));

// 1. First filter players
const filteredPlayers = combinedData.filter(player => {
  const events = parseInt(player['EVNTS']) || 0;
  const cutsMade = parseInt(player['CUTS']) || 0;
  return !(events < 15 && cutsMade < 10);
});

// 2. Add percentages and calculate numeric value for sorting
const withPercentages = filteredPlayers.map(player => {
  const cuts = parseInt(player['CUTS']) || 0;
  const events = parseInt(player['EVNTS']) || 1; // Use 1 to avoid division by zero
  const percentage = (cuts / events) * 100;
  
  return {
    ...player,
    cutsPercentage: percentage.toFixed(1) + '%',
    _cutsPercentageValue: percentage // Hidden numeric value for sorting
  };
});

// 3. Sort by cuts percentage (highest first)
const sortedByPercentage = [...withPercentages].sort((a, b) => {
  return b._cutsPercentageValue - a._cutsPercentageValue;
});

// 4. Remove the temporary sorting value (optional)
const finalResults = sortedByPercentage.map(player => {
  const { _cutsPercentageValue, ...rest } = player;
  return rest;
});

console.log("Top 10 players by cuts percentage:");
console.log(finalResults.slice(0, 10));

// Save results
//fs.writeFileSync('sorted-golf-stats.json', JSON.stringify(finalResults, null, 2));