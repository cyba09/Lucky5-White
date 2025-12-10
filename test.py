import csv
from collections import Counter

input_file = "test.csv"
output_file = "sorted.csv"

# Step 1: Sort and write to new file
all_numbers = []

with open(input_file, mode="r", newline="") as infile, open(output_file, mode="w", newline="") as outfile:
    reader = csv.reader(infile)
    writer = csv.writer(outfile)

    header = next(reader)
    writer.writerow(header)  # keep same header

    for row in reader:
        date = row[0]
        numbers = sorted(map(int, row[1:6]))
        writer.writerow([date] + numbers)
        all_numbers.extend(numbers)

# Step 2: Count frequency of each number
count = Counter(all_numbers)

# Ensure all numbers 1–36 are in the count, even if 0
for num in range(1, 37):
    count[num] = count.get(num, 0)

# Step 3: Find least appearing number(s)
min_freq = min(count.values())
least_numbers = [num for num, freq in count.items() if freq == min_freq]

# Step 4: Check distribution uniformity
total_numbers = len(all_numbers)
expected_per_number = total_numbers / 36

print("\n===== RESULTS =====")
print(f"Total draws analyzed: {total_numbers // 5}")
print(f"Total numbers recorded: {total_numbers}")
print(f"Expected appearances per number (if uniform): {expected_per_number:.2f}")

print("\nLeast appearing number(s):")
for n in least_numbers:
    print(f"  {n} → {count[n]} times (expected ≈ {expected_per_number:.2f})")

print("\nNumber frequency distribution (1–36):")
for n in range(1, 37):
    print(f"{n:2d}: {count[n]}")

# Step 5: Quick uniformity check
max_freq = max(count.values())
diff = max_freq - min_freq
if diff <= 1:
    print("\n✅ The distribution is nearly uniform.")
else:
    print(f"\n⚠️ The distribution is not uniform. Range of frequencies: {min_freq}–{max_freq}.")
