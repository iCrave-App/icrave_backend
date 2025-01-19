# ICrave Matching Algorithm Documentation

## Core Components

### 1. Base Score Calculation (70% of Total)
The algorithm calculates three primary components that form the base matching score:

#### a. Interest Overlap Score (30%)
```typescript
const interestScore = (commonInterests.length / Math.max(user1.interests.length, 1)) * 30
```
- Identifies common interests between two users
- Normalizes based on the maximum number of interests
- Weighted at 30% of the total base score
- Example: If User A has 10 interests and shares 5 with User B, score = (5/10) * 30 = 15

#### b. Question Compatibility Score (50%)
```typescript
questionScore = (matchingAnswers / totalQuestions) * questionWeight * 50
```
- Compares answers to onboarding questions
- Each question has a weight (1-10) based on importance
- Dealbreaker questions can nullify matches entirely
- Categories (lifestyle, preferences, dealbreakers) weighted differently
- Example: If 8/10 answers match on questions with average weight 5: (8/10) * 5 * 50 = 20

#### c. Distance Score (20%)
```typescript
distanceScore = Math.max(0, (100 - distanceInKm) / 100) * 20
```
- Inversely proportional to distance
- Caps at maximum preferred distance
- Example: If users are 20km apart: (100-20)/100 * 20 = 16

### 2. Dynamic Modifiers (30% of Total)

#### a. Popularity Boost (20%)
```typescript
popularityScore = (likes / totalInteractions) * popularityWeight
```
- Based on like/dislike ratio
- Requires minimum interaction threshold (10 interactions)
- Prevents artificial inflation
- Example: If user has 80 likes and 20 dislikes: (80/100) * 20 = 16

#### b. Activity Score (10%)
```typescript
activityScore = min(recentInteractions / 50, 1) * activityWeight
```
- Based on past 7 days of activity
- Encourages active users
- Capped at maximum value
- Example: If 25 interactions in past week: min(25/50, 1) * 10 = 5

## Final Score Calculation

```typescript
finalScore = baseScore * (1 + popularityBoost + activityScore)
```

### Example Calculation:
```
Base Score = 51 (Interest: 15 + Questions: 20 + Distance: 16)
Popularity Boost = 0.16 (16%)
Activity Score = 0.05 (5%)

Final Score = 51 * (1 + 0.16 + 0.05) = 61.71
```

## Filtering and Exclusions

1. **Hard Filters**:
   - Blocked users (bi-directional)
   - Previously interacted users
   - Age preferences
   - Distance limits
   - Gender preferences
   - Dealbreaker questions

2. **Soft Filters**:
   - Profile completion status
   - Account activity status
   - Verification status

## Match Queue Generation

1. **Initial Pool Creation**:
   ```typescript
   const potentialMatches = await findUsersWithinCriteria(user, {
     maxDistance,
     ageRange,
     genderPreference
   });
   ```

2. **Score Calculation**:
   ```typescript
   const scoredMatches = await Promise.all(
     potentialMatches.map(match => calculateMatchScore(user, match))
   );
   ```

3. **Queue Optimization**:
   - Sorts by final score
   - Applies diversity rules (not all high-score matches at once)
   - Implements exposure fairness
   - Uses time decay for older matches

## Performance Optimizations

1. **Caching Strategy**:
   - Caches base scores for 24 hours
   - Real-time updates for dynamic modifiers
   - Periodic bulk updates for all users

2. **Batch Processing**:
   - Updates scores in batches of 100 users
   - Uses bulk write operations
   - Implements connection pooling

3. **Index Optimization**:
   - Compound indexes for common queries
   - Geospatial indexes for location queries
   - Filtered indexes for active users

## Score Decay and Updates

1. **Time-Based Decay**:
   ```typescript
   const timeDecay = 1 - (daysSinceLastActive * 0.1)
   ```
   - Reduces scores for inactive users
   - Maximum decay of 50%
   - Resets on user activity

2. **Update Triggers**:
   - User profile changes
   - New interactions
   - Location changes
   - Preference updates

## Error Handling

1. **Score Normalization**:
   - Handles missing data gracefully
   - Provides minimum viable scores
   - Caps maximum scores

2. **Edge Cases**:
   - Handles new users with limited data
   - Manages inactive users
   - Processes deleted accounts