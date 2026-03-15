"""Prepare world NPL data for the Leaflet app.

This script is optional for the user. The final app already includes the processed
JS data file. It is kept here for transparency and easy regeneration.
"""
from pathlib import Path
import json
import re
import unicodedata

import geopandas as gpd
import pandas as pd

BASE = Path(__file__).resolve().parent
CSV = BASE / '..' / 'work_source_placeholder' / 'Adil1243.csv'
SHP = BASE / '..' / 'work_source_placeholder' / 'adilclip.shp'
OUT = BASE / 'data' / 'world_npl.js'


def norm(text: str) -> str:
    text = '' if text is None else str(text).strip()
    text = unicodedata.normalize('NFKD', text).encode('ascii', 'ignore').decode('ascii')
    text = text.replace('&', 'and')
    text = re.sub(r'\s+', ' ', text)
    return text.lower()


def main() -> None:
    years = [str(y) for y in range(2000, 2025)]
    df = pd.read_csv(CSV, encoding='latin1')
    for year in years:
        df[year] = pd.to_numeric(df[year], errors='coerce')

    name_map = {
        'Bolivia (Plurinational State of)': 'Bolivia',
        'China, Hong Kong Special Administrative Region': 'Hong Kong',
        'China, Macao Special Administrative Region': 'Macao',
        'Curaçao': 'Curacao',
        'Czechia': 'Czech Republic',
        'Democratic Republic of the Congo': 'Congo DRC',
        'Micronesia (Federated States of)': 'Micronesia',
        'Netherlands (Kingdom of the)': 'Netherlands',
        'Republic of Korea': 'South Korea',
        'Republic of Moldova': 'Moldova',
        'Sint Maarten (Dutch part)': 'Sint Maarten',
        'State of Palestine': 'Palestinian Territory',
        'Türkiye': 'Turkiye',
        'United Kingdom of Great Britain and Northern Ireland': 'United Kingdom',
        'United Republic of Tanzania': 'Tanzania',
        'United States of America': 'United States',
        'Viet Nam': 'Vietnam',
    }

    df['join_name'] = df['GeoAreaName'].replace(name_map)
    df['join_norm'] = df['join_name'].map(norm)

    gdf = gpd.read_file(SHP)
    gdf = gdf[gdf['COUNTRY'] != 'Antarctica'].copy()
    gdf['join_norm'] = gdf['COUNTRY'].map(norm)

    joined = gdf.merge(df[['GeoAreaCode', 'GeoAreaName', 'join_name', 'join_norm'] + years], on='join_norm', how='left')
    joined = joined.to_crs(4326)
    joined['geometry'] = joined.geometry.simplify(0.04, preserve_topology=True)

    keep = ['COUNTRY', 'ISO', 'COUNTRYAFF', 'AFF_ISO', 'GeoAreaCode', 'GeoAreaName', 'join_name'] + years + ['geometry']
    joined = joined[keep].rename(columns={
        'COUNTRY': 'country',
        'ISO': 'iso2',
        'COUNTRYAFF': 'country_aff',
        'AFF_ISO': 'aff_iso',
        'GeoAreaCode': 'geo_code',
        'GeoAreaName': 'data_name',
        **{year: f'y{year}' for year in years},
    })

    joined['geo_code'] = joined['geo_code'].astype('Int64')
    geojson = json.loads(joined.to_json(drop_id=True))
    for feat in geojson['features']:
        for key, value in list(feat['properties'].items()):
            if isinstance(value, float) and value != value:
                feat['properties'][key] = None

    meta = {
        'defaultYear': 2021,
        'years': [int(y) for y in years],
        'breaks': [0, 5, 10, 15, 30, 60],
    }
    OUT.write_text(
        'window.nplMeta = ' + json.dumps(meta, ensure_ascii=False, separators=(',', ':')) + ';\n'
        'window.worldNplData = ' + json.dumps(geojson, ensure_ascii=False, separators=(',', ':')) + ';\n',
        encoding='utf-8',
    )


if __name__ == '__main__':
    main()
