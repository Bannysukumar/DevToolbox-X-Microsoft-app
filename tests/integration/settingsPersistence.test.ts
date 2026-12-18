import { beforeEach, describe, expect, it } from 'vitest'
import { useAppStore } from '../../src/renderer/src/stores/appStore'

describe('settings persistence store', () => {
  beforeEach(() => {
    localStorage.clear()
    useAppStore.setState({
      favorites: [],
      recentTools: [],
      operationCount: 0,
      collections: [],
      apiHistory: [],
      clipboardHistory: [],
      recentFiles: [],
      theme: 'dark',
      allowPrivateNetwork: false
    })
  })

  it('records operations and favorites', () => {
    const store = useAppStore.getState()
    store.toggleFavorite('json-formatter')
    store.recordOperation()
    store.openTool('json-formatter')
    const next = useAppStore.getState()
    expect(next.favorites).toContain('json-formatter')
    expect(next.operationCount).toBe(1)
    expect(next.recentTools[0]).toBe('json-formatter')
  })

  it('exports and imports settings', () => {
    useAppStore.getState().toggleFavorite('api-tester')
    useAppStore.getState().setAllowPrivateNetwork(true)
    const exported = useAppStore.getState().exportSettings()
    expect(exported.favorites).toContain('api-tester')
    expect(exported.allowPrivateNetwork).toBe(true)

    useAppStore.getState().importSettings({
      favorites: ['jwt-decoder'],
      allowPrivateNetwork: false,
      theme: 'light'
    })
    const imported = useAppStore.getState()
    expect(imported.favorites).toEqual(['jwt-decoder'])
    expect(imported.allowPrivateNetwork).toBe(false)
    expect(imported.theme).toBe('light')
  })

  it('creates collections from favorites and clears history', () => {
    useAppStore.getState().toggleFavorite('regex-tester')
    useAppStore.getState().createCollectionFromFavorites('My set')
    expect(useAppStore.getState().collections[0].toolIds).toContain('regex-tester')
    useAppStore.getState().addApiHistory({
      id: '1',
      method: 'GET',
      url: 'https://example.com',
      timestamp: Date.now()
    })
    useAppStore.getState().clearHistory()
    expect(useAppStore.getState().apiHistory).toHaveLength(0)
    expect(useAppStore.getState().recentTools).toHaveLength(0)
  })
})
