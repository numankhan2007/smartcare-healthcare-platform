package com.smartcare.health.service;

import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Estimates daily calorie and macronutrient totals from free-text meal descriptions
 * when explicit values are omitted.
 */
public final class NutritionEstimator {

    public record MacroEstimate(int calories, double proteinG, double carbsG, double fatG, double fiberG, boolean matchedKnownFoods) {}

    private static final Map<String, double[]> FOOD_DB = new LinkedHashMap<>();
    private static final Pattern QTY_PREFIX = Pattern.compile("(\\d+)\\s+");

    static {
        // {calories, proteinG, carbsG, fatG, fiberG}
        FOOD_DB.put("idli", new double[]{58, 2.0, 12.0, 0.4, 0.8});
        FOOD_DB.put("dosa", new double[]{168, 4.0, 29.0, 3.8, 1.5});
        FOOD_DB.put("sambar", new double[]{95, 4.5, 14.0, 2.0, 3.2});
        FOOD_DB.put("chutney", new double[]{70, 1.5, 6.0, 4.5, 1.2});
        FOOD_DB.put("poha", new double[]{250, 5.0, 46.0, 4.5, 2.8});
        FOOD_DB.put("upma", new double[]{240, 6.0, 40.0, 6.0, 3.0});
        FOOD_DB.put("oats", new double[]{150, 5.5, 27.0, 2.5, 4.0});
        FOOD_DB.put("oatmeal", new double[]{160, 6.0, 28.0, 3.0, 4.2});
        FOOD_DB.put("roti", new double[]{105, 3.2, 20.0, 1.4, 2.8});
        FOOD_DB.put("chapati", new double[]{105, 3.2, 20.0, 1.4, 2.8});
        FOOD_DB.put("paratha", new double[]{230, 5.0, 31.0, 9.5, 3.0});
        FOOD_DB.put("rice", new double[]{205, 4.2, 45.0, 0.5, 0.8});
        FOOD_DB.put("dal", new double[]{180, 9.5, 26.0, 4.0, 6.5});
        FOOD_DB.put("paneer", new double[]{265, 18.0, 3.5, 20.0, 0.0});
        FOOD_DB.put("chicken", new double[]{220, 32.0, 0.0, 9.0, 0.0});
        FOOD_DB.put("fish", new double[]{200, 28.0, 0.0, 9.0, 0.0});
        FOOD_DB.put("egg", new double[]{78, 6.3, 0.6, 5.3, 0.0});
        FOOD_DB.put("salad", new double[]{110, 3.5, 12.0, 5.0, 4.5});
        FOOD_DB.put("curd", new double[]{98, 5.5, 7.0, 5.0, 0.0});
        FOOD_DB.put("yogurt", new double[]{110, 8.0, 10.0, 3.5, 0.0});
        FOOD_DB.put("milk", new double[]{120, 6.5, 10.0, 6.0, 0.0});
        FOOD_DB.put("coffee", new double[]{65, 2.0, 8.0, 2.5, 0.0});
        FOOD_DB.put("tea", new double[]{55, 1.5, 8.0, 1.8, 0.0});
        FOOD_DB.put("banana", new double[]{105, 1.3, 27.0, 0.4, 3.1});
        FOOD_DB.put("apple", new double[]{95, 0.5, 25.0, 0.3, 4.4});
        FOOD_DB.put("almonds", new double[]{160, 6.0, 6.0, 14.0, 3.5});
        FOOD_DB.put("sandwich", new double[]{290, 11.0, 36.0, 10.0, 3.5});
        FOOD_DB.put("pasta", new double[]{320, 11.0, 58.0, 5.0, 3.0});
        FOOD_DB.put("soup", new double[]{130, 5.0, 18.0, 3.5, 2.5});
    }

    private NutritionEstimator() {}

    public static MacroEstimate estimate(String foodText) {
        if (foodText == null || foodText.isBlank()) {
            return new MacroEstimate(250, 8.0, 35.0, 8.0, 3.0, false);
        }
        String lower = foodText.toLowerCase(Locale.ROOT);
        double cal = 0, pro = 0, carb = 0, fat = 0, fib = 0;
        boolean matched = false;

        for (Map.Entry<String, double[]> entry : FOOD_DB.entrySet()) {
            String key = entry.getKey();
            Pattern itemPattern = Pattern.compile("(?:(\\d+)\\s+)?\\b" + Pattern.quote(key) + "s?\\b");
            Matcher m = itemPattern.matcher(lower);
            if (m.find()) {
                matched = true;
                int qty = 1;
                if (m.group(1) != null) {
                    try {
                        qty = Math.min(10, Math.max(1, Integer.parseInt(m.group(1))));
                    } catch (NumberFormatException ignored) {
                        qty = 1;
                    }
                }
                double[] vals = entry.getValue();
                cal += vals[0] * qty;
                pro += vals[1] * qty;
                carb += vals[2] * qty;
                fat += vals[3] * qty;
                fib += vals[4] * qty;
            }
        }

        if (!matched) {
            return new MacroEstimate(320, 10.0, 44.0, 11.0, 4.0, false);
        }

        return new MacroEstimate(
                (int) Math.round(cal),
                round1(pro),
                round1(carb),
                round1(fat),
                round1(fib),
                true
        );
    }

    private static double round1(double val) {
        return Math.round(val * 10.0) / 10.0;
    }
}
