package ch.hackapertus.insurance;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.NumberFormat;
import java.util.Locale;

record CostSharingEstimate(BigDecimal coveredBill, BigDecimal remainingDeductible,
                           BigDecimal copaymentRate, BigDecimal remainingCopaymentCap) {
    boolean isValid() {
        return isAmount(coveredBill) && coveredBill.signum() > 0
                && isAmount(remainingDeductible)
                && isAmount(copaymentRate) && copaymentRate.compareTo(BigDecimal.ONE) <= 0
                && (remainingCopaymentCap == null || isAmount(remainingCopaymentCap));
    }

    private static boolean isAmount(BigDecimal amount) {
        return amount != null && amount.signum() >= 0 && amount.scale() <= 2
                && amount.compareTo(BigDecimal.valueOf(1_000_000_000)) < 0;
    }

    String format(String language) {
        BigDecimal deductible = coveredBill.min(remainingDeductible);
        BigDecimal copayment = coveredBill.subtract(deductible)
                .multiply(copaymentRate).setScale(2, RoundingMode.HALF_UP);
        if (remainingCopaymentCap != null) {
            copayment = copayment.min(remainingCopaymentCap);
        }
        BigDecimal patient = deductible.add(copayment);
        BigDecimal insurer = coveredBill.subtract(patient);
        NumberFormat amounts = NumberFormat.getNumberInstance(Locale.forLanguageTag(language + "-CH"));
        amounts.setMinimumFractionDigits(2);
        amounts.setMaximumFractionDigits(2);
        String result = switch (language) {
            case "de" -> "Geschätzter Eigenanteil: CHF %s (CHF %s Franchise + CHF %s Selbstbehalt). Anteil der Versicherung: CHF %s.";
            case "gsw" -> "Du zahlisch öppe CHF %s (CHF %s Franchise + CHF %s Selbstbehalt). D Versicherig übernimmt öppe CHF %s.";
            case "fr" -> "Votre part estimée est de CHF %s (CHF %s de franchise + CHF %s de quote-part). Part de l’assurance : CHF %s.";
            case "it" -> "La tua quota stimata è di CHF %s (CHF %s di franchigia + CHF %s di aliquota percentuale). Quota dell’assicurazione: CHF %s.";
            default -> "Your estimated share is CHF %s (CHF %s deductible + CHF %s co-payment). The insurer's estimated share is CHF %s.";
        };
        String assumption = switch (language) {
            case "de" -> "Die Schätzung setzt voraus, dass die jährliche Höchstgrenze für den Selbstbehalt genügend Spielraum lässt.";
            case "gsw" -> "Das gilt, wenn bi dim jährliche Maximum für de Selbstbehalt no gnueg übrig isch.";
            case "fr" -> "Cette estimation suppose que le plafond annuel de la quote-part laisse une marge suffisante.";
            case "it" -> "La stima presume che rimanga un margine sufficiente prima del limite annuo dell’aliquota percentuale.";
            default -> "This assumes you have enough room under the annual co-payment cap.";
        };
        return result.formatted(amounts.format(patient), amounts.format(deductible),
                amounts.format(copayment), amounts.format(insurer))
                + (remainingCopaymentCap == null ? " " + assumption : "");
    }
}
