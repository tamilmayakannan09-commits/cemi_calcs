import re

# A simplified periodic table database (atomic masses in g/mol)
ATOMIC_MASSES = {
    'H': 1.008, 'He': 4.0026, 'Li': 6.94, 'Be': 9.0122, 'B': 10.81, 'C': 12.011,
    'N': 14.007, 'O': 15.999, 'F': 18.998, 'Ne': 20.180, 'Na': 22.990, 'Mg': 24.305,
    'Al': 26.982, 'Si': 28.085, 'P': 30.974, 'S': 32.06, 'Cl': 35.45, 'K': 39.098,
    'Ar': 39.95, 'Ca': 40.078, 'Fe': 55.845, 'Cu': 63.546, 'Zn': 65.38,
    # Add more elements as needed
}

def calculate_molecular_weight(formula: str) -> float:
    """
    Calculates the total molecular mass of a chemical formula.
    Example: 'H2O' -> 18.015, 'CO2' -> 44.009, 'C6H12O6' -> 180.156
    """
    # Regex to match element symbol and an optional quantity (e.g., 'C', 'H12', 'O6')
    pattern = r'([A-Z][a-z]*)(\d*)'
    matches = re.findall(pattern, formula)
    
    if not matches:
        raise ValueError(f"Invalid formula: '{formula}'")
        
    total_mass = 0.0
    for element, quantity_str in matches:
        if element not in ATOMIC_MASSES:
            raise ValueError(f"Unknown element: '{element}'")
        
        # If no quantity is specified, it's 1 (e.g., 'O' in 'H2O')
        quantity = int(quantity_str) if quantity_str else 1
        total_mass += ATOMIC_MASSES[element] * quantity
        
    return total_mass

if __name__ == '__main__':
    # Examples
    formulas = ['H2O', 'CO2', 'C6H12O6', 'NaCl']
    for formula in formulas:
        try:
            mass = calculate_molecular_weight(formula)
            print(f"Molecular weight of {formula}: {mass:.3f} g/mol")
        except ValueError as e:
            print(f"Error calculating {formula}: {e}")
