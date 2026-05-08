import math

def calculate_ph(h_plus_concentration: float) -> float:
    """
    Calculates the pH of a solution given the H+ ion concentration.
    Formula: pH = -log10([H+])
    """
    if h_plus_concentration <= 0:
        raise ValueError("H+ concentration must be greater than 0.")
    
    return -math.log10(h_plus_concentration)

if __name__ == '__main__':
    # Try a few common concentrations (e.g., 1x10^-4 M as requested)
    concentrations = [1e-4, 1e-7, 1e-1, 2.5e-3]
    
    for conc in concentrations:
        ph = calculate_ph(conc)
        print(f"H+ Concentration: {conc:1.1e} M -> pH: {ph:.2f}")
